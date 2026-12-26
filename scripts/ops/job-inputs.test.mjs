import { globSync, readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { describe, expect, it } from 'vitest';

import { getJobDecision, JOB } from './changed-areas.mjs';

const ROOT_DIR = join(import.meta.dirname, '..', '..');
const API_DIR = 'apps/api';
const WORKSPACE_PROTOCOL = 'workspace:';
const IGNORED_DIR_PATTERN = /(?:^|\/)(?:node_modules|dist|\.next)(?:\/|$)/u;

const readRootFile = (path) => readFileSync(join(ROOT_DIR, path), 'utf8');

const listFileList = (pattern) =>
  globSync(pattern, { cwd: ROOT_DIR, exclude: (path) => IGNORED_DIR_PATTERN.test(path) });

// The globs of the workspace: the fixtures of the lint rules hold manifests with the same names.
const [WORKSPACE_LIST] = readRootFile('pnpm-workspace.yaml').match(/^packages:\n(?: {2}- .*\n)+/u);
const MANIFEST_MAP = new Map(
  [...WORKSPACE_LIST.matchAll(/'(?<glob>[^']+)'/gu)]
    .flatMap(({ groups }) => listFileList(`${groups.glob}/package.json`))
    .map((path) => {
      const manifest = JSON.parse(readRootFile(path));

      return [manifest.name, { ...manifest, dir: posix.dirname(path) }];
    }),
);

const listWorkspaceNameList = ({ dependencies, devDependencies, peerDependencies }) =>
  Object.entries({ ...dependencies, ...devDependencies, ...peerDependencies })
    .filter(([, version]) => version.startsWith(WORKSPACE_PROTOCOL))
    .map(([name]) => name);

// The package itself and every workspace package that it needs, also through another one.
const listDirList = (name) => {
  const nameSet = new Set([name]);

  // A set also visits what is added to it during the loop.
  for (const dependencyName of nameSet) {
    for (const nextName of listWorkspaceNameList(MANIFEST_MAP.get(dependencyName))) {
      nameSet.add(nextName);
    }
  }

  return [...nameSet].map((dependencyName) => MANIFEST_MAP.get(dependencyName).dir);
};

describe('the packages that a job tests', () => {
  it.each([
    ['@supertool/api', JOB.TEST_API],
    ['@supertool/storybook', JOB.STORYBOOK],
  ])('%s: a change of any package it depends on runs %s', (name, job) => {
    const dirList = listDirList(name);

    expect(dirList).toContain('packages/shared/core');
    expect(dirList.filter((dir) => !getJobDecision([`${dir}/package.json`]).jobs[job].run)).toEqual(
      [],
    );
  });
});

// `join(__dirname, '..', 'x')`, `resolve(process.cwd(), 'x')`: vitest starts in the package.
const JOINED_PATH_PATTERN =
  /(?<base>__dirname|import\.meta\.dirname|process\.cwd\(\))(?<rest>(?:,\s*'[^']*')+)/gu;
const QUOTED_PATTERN = /'(?<text>[^']*)'/gu;
// Any other text with `..` in it. Only an import and a URL say what it starts from.
const PARENT_PATH_PATTERN =
  /(?<start>\bfrom |\bimport |\bimport\(|\bURL\(|\bmock\()?['"`](?<path>(?:[^'"`\s]*\/)?\.\.(?:\/[^'"`\s]*)?)['"`]/gu;
const UNKNOWN_BASE = '(unknown base)';
// This helper writes the path into a file of a new directory under `node_modules/.tmp`.
const WRITTEN_FILE_DIR_MAP = {
  'apps/api/test/helpers/build-api.ts': 'apps/api/node_modules/.tmp/api-build',
};

const listReadPathList = ({ path, source }) => {
  const dir = posix.dirname(path);
  const joinedList = [...source.matchAll(JOINED_PATH_PATTERN)].map(({ groups }) =>
    posix.join(
      groups.base === 'process.cwd()' ? API_DIR : dir,
      ...[...groups.rest.matchAll(QUOTED_PATTERN)].map((match) => match.groups.text),
    ),
  );
  const otherSource = source.replaceAll(JOINED_PATH_PATTERN, '');
  const parentList = [...otherSource.matchAll(PARENT_PATH_PATTERN)].map(({ groups }) => {
    const base = groups.start === undefined ? WRITTEN_FILE_DIR_MAP[path] : dir;

    return base === undefined ? `${UNKNOWN_BASE} ${groups.path}` : posix.join(base, groups.path);
  });

  return [...joinedList, ...parentList];
};

const checkIsOutsideApi = (path) => path !== API_DIR && !path.startsWith(`${API_DIR}/`);

describe('the files that the API and its specs read', () => {
  it('are in the package, so the API tests run when one of them changes', () => {
    const fileList = listFileList(`${API_DIR}/**/*.{ts,mts}`);
    const outsideList = fileList.flatMap((path) =>
      listReadPathList({ path, source: readRootFile(path) })
        .filter(checkIsOutsideApi)
        .map((readPath) => `${path} → ${readPath}`),
    );

    // Without a file the check would pass and read nothing.
    expect(fileList).not.toEqual([]);
    expect(outsideList).toEqual([]);
  });

  it.each([
    ["join(__dirname, '..', '..', '..', 'docker', 'a.yml')", 'apps/docker/a.yml'],
    ["resolve(process.cwd(), '../../docs/a.json')", 'docs/a.json'],
    ["import { a } from '../../../../packages/widgets/src/a';", 'packages/widgets/src/a'],
    ["new URL('../../../e2e/a.json', import.meta.url)", 'apps/e2e/a.json'],
    ["resolve(directory, '..', 'x')", `${UNKNOWN_BASE} ..`],
  ])('sees the path in %s', (source, expected) => {
    expect(listReadPathList({ path: 'apps/api/src/a/b.ts', source })).toEqual([expected]);
  });
});
