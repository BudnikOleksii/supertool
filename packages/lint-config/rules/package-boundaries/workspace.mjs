import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';

import { getPackageType } from './package-map.mjs';

export const PACKAGE_MANIFEST = 'package.json';
export const ROOT_DIRECTORY = '.';

const INTERNAL_SCOPE = '@supertool/';
const WORKSPACE_FILE = 'pnpm-workspace.yaml';
const WORKSPACE_PACKAGES_KEY_PATTERN = /^packages:\s*$/u;
const WORKSPACE_ENTRY_PATTERN = /^\s+-\s+['"]?(?<glob>[^'"\s#]+)['"]?/u;
const TOP_LEVEL_LINE_PATTERN = /^\S/u;
const SEGMENT_WILDCARD = '*';
const PARENT_DIRECTORY = '..';
const SKIPPED_DIRECTORY_LIST = ['node_modules'];

const manifestCache = new Map();

export const convertToPosixPath = (path) => path.split(sep).join('/');

export const readManifest = (directory) => {
  const path = join(directory, PACKAGE_MANIFEST);

  if (!manifestCache.has(path)) {
    manifestCache.set(path, existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : undefined);
  }

  return manifestCache.get(path);
};

export const checkIsInside = ({ root, path }) => {
  const relativePath = relative(root, path);

  return (
    relativePath !== PARENT_DIRECTORY &&
    !relativePath.startsWith(`${PARENT_DIRECTORY}${sep}`) &&
    !isAbsolute(relativePath)
  );
};

export const findPackage = ({ path, root }) => {
  let directory = path;

  while (checkIsInside({ root, path: directory })) {
    const manifest = readManifest(directory);

    if (manifest !== undefined) {
      const packageDirectory = convertToPosixPath(relative(root, directory));

      return {
        directory,
        name: manifest.name ?? packageDirectory,
        type: getPackageType(manifest.name, packageDirectory),
        subpath: convertToPosixPath(relative(directory, path)),
      };
    }

    if (directory === root) {
      return undefined;
    }

    directory = dirname(directory);
  }

  return undefined;
};

export const findImporter = ({ filename, root }) => {
  const importer = findPackage({ path: dirname(filename), root });

  if (importer === undefined) {
    return undefined;
  }

  return { ...importer, subpath: convertToPosixPath(relative(importer.directory, filename)) };
};

const resolveScopedTarget = (specifier) => {
  const [scope, name, ...restList] = specifier.split('/');
  const packageName = `${scope}/${name}`;

  return { name: packageName, type: getPackageType(packageName), subpath: restList.join('/') };
};

export const resolveImportTarget = ({ specifier, filename, root }) => {
  if (specifier.startsWith(INTERNAL_SCOPE)) {
    return resolveScopedTarget(specifier);
  }

  if (!specifier.startsWith('.')) {
    return undefined;
  }

  const path = resolve(dirname(filename), specifier);

  if (!checkIsInside({ root, path })) {
    return undefined;
  }

  const target = findPackage({ path, root });

  if (target === undefined) {
    return undefined;
  }

  return {
    name: target.name,
    type: target.type,
    subpath: target.subpath,
  };
};

export const parseWorkspaceGlobList = (text) => {
  const lineList = text.split('\n');
  const startIndex = lineList.findIndex((line) => WORKSPACE_PACKAGES_KEY_PATTERN.test(line));

  if (startIndex === -1) {
    return [];
  }

  const globList = [];

  for (const line of lineList.slice(startIndex + 1)) {
    if (TOP_LEVEL_LINE_PATTERN.test(line)) {
      break;
    }

    const match = WORKSPACE_ENTRY_PATTERN.exec(line);

    if (match !== null) {
      globList.push(match.groups.glob);
    }
  }

  return globList;
};

const listChildDirectoryNames = (directory) => {
  if (!existsSync(directory)) {
    return [];
  }

  return readdirSync(directory, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isDirectory() &&
        !entry.name.startsWith('.') &&
        !SKIPPED_DIRECTORY_LIST.includes(entry.name),
    )
    .map((entry) => entry.name)
    .toSorted();
};

export const expandWorkspaceGlob = ({ root, glob }) => {
  const segmentList = glob.split('/').filter((segment) => segment !== '' && segment !== '.');

  if (segmentList.some((segment) => segment.includes('*') && segment !== SEGMENT_WILDCARD)) {
    throw new Error(
      `pnpm-workspace.yaml: the glob "${glob}" is not supported by package-boundaries; use plain directories and "*" segments`,
    );
  }

  return segmentList.reduce(
    (directoryList, segment) =>
      directoryList.flatMap((directory) =>
        segment === SEGMENT_WILDCARD
          ? listChildDirectoryNames(join(root, directory)).map((name) =>
              directory === ROOT_DIRECTORY ? name : `${directory}/${name}`,
            )
          : [directory === ROOT_DIRECTORY ? segment : `${directory}/${segment}`],
      ),
    [ROOT_DIRECTORY],
  );
};

export const listWorkspacePackageList = (root) => {
  const workspacePath = join(root, WORKSPACE_FILE);
  const globList = existsSync(workspacePath)
    ? parseWorkspaceGlobList(readFileSync(workspacePath, 'utf8'))
    : [];
  const directoryList = [
    ROOT_DIRECTORY,
    ...new Set(globList.flatMap((glob) => expandWorkspaceGlob({ root, glob }))),
  ];

  return directoryList
    .map((directory) => ({
      directory,
      manifest: readManifest(join(root, directory)),
    }))
    .filter(({ manifest }) => manifest !== undefined);
};

export const prepareManifestFile = (directory) =>
  directory === ROOT_DIRECTORY ? PACKAGE_MANIFEST : `${directory}/${PACKAGE_MANIFEST}`;
