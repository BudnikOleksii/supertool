import {
  DEV_DEPENDENCY_SECTION,
  getDeclareVerdict,
  getPackageType,
  IMPORT_VERDICT,
  PACKAGE_TYPE,
} from './package-map.mjs';
import { listWorkspacePackageList, prepareManifestFile } from './workspace.mjs';

export const RULE_ID = 'package-boundaries/declared-dependencies';

const SECTION_LIST = [
  'dependencies',
  DEV_DEPENDENCY_SECTION,
  'peerDependencies',
  'optionalDependencies',
];
const INTERNAL_SCOPE = '@supertool/';
const WORKSPACE_PROTOCOL = 'workspace:';

const checkIsInternal = ({ name, version, workspaceNameList }) =>
  name.startsWith(INTERNAL_SCOPE) ||
  workspaceNameList.includes(name) ||
  String(version).startsWith(WORKSPACE_PROTOCOL);

const getInternalProblem = ({ manifest, importerType, name, section, directoryByName }) => {
  const targetType = getPackageType(name, directoryByName[name]);

  if (targetType === PACKAGE_TYPE.ADAPTER && importerType !== PACKAGE_TYPE.APP_SHELL) {
    return `${manifest.name} declares the adapter ${name} in ${section}; only @supertool/app-shell depends on adapters.`;
  }

  if (targetType === undefined) {
    return `${manifest.name} (${importerType}) declares ${name} in ${section}, which has no type in the package map.`;
  }

  const verdict = getDeclareVerdict({ importerType, targetType, section });

  if (verdict === IMPORT_VERDICT.TEST_ONLY) {
    return `${manifest.name} (${importerType}) declares ${name} (${targetType}) in ${section}; it is allowed only as a devDependency.`;
  }

  if (verdict === IMPORT_VERDICT.FORBIDDEN) {
    return `${manifest.name} (${importerType}) declares ${name} (${targetType}) in ${section}, an edge target-architecture §2 does not list.`;
  }

  return undefined;
};

const getExternalProblem = ({ manifest, importerType, name, section }) => {
  if (importerType === PACKAGE_TYPE.CORE && section !== DEV_DEPENDENCY_SECTION) {
    return `${manifest.name} (core) declares ${name} in ${section}; core has no runtime dependency at all.`;
  }

  return undefined;
};

export const getDeclaredDependencyProblemList = ({ directory, manifest, directoryByName = {} }) => {
  const importerType = getPackageType(manifest.name, directory);
  const workspaceNameList = Object.keys(directoryByName);

  if (importerType === undefined) {
    return [];
  }

  return SECTION_LIST.flatMap((section) =>
    Object.entries(manifest[section] ?? {})
      .filter(([name]) => name !== manifest.name)
      .map(([name, version]) =>
        checkIsInternal({ name, version, workspaceNameList })
          ? getInternalProblem({ manifest, importerType, name, section, directoryByName })
          : getExternalProblem({ manifest, importerType, name, section }),
      )
      .filter((problem) => problem !== undefined),
  );
};

export const getDeclaredDependencyViolationList = (packageList) => {
  const directoryByName = Object.fromEntries(
    packageList.map(({ directory, manifest }) => [manifest.name, directory]),
  );

  return packageList.flatMap(({ directory, manifest }) =>
    getDeclaredDependencyProblemList({ directory, manifest, directoryByName }).map((message) => ({
      file: prepareManifestFile(directory),
      message,
    })),
  );
};

export const checkDeclaredDependenciesRepo = ({ repoRoot }) =>
  getDeclaredDependencyViolationList(listWorkspacePackageList(repoRoot));

export const checkDeclaredDependenciesFixtureCase = ({ path }) =>
  checkDeclaredDependenciesRepo({ repoRoot: path }).map(
    ({ file, message }) => `${file}: ${message}`,
  );
