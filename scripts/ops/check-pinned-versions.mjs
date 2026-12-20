import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { argv, exit, stdout } from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

export const SOURCE_PATH = {
  NVMRC: '.nvmrc',
  ROOT_PACKAGE: 'package.json',
  ENV_VERSIONS_ACTION: '.github/actions/env-versions/action.yml',
  API_DOCKERFILE: 'docker/api.Dockerfile',
  WEB_DOCKERFILE: 'docker/web.Dockerfile',
  WORKSPACE: 'pnpm-workspace.yaml',
  DOCKER_COMPOSE: 'docker/docker-compose.yml',
  E2E_COMPOSE: 'apps/e2e/docker-compose.yml',
  POSTGRES_CONTAINER: 'apps/api/test/helpers/postgres-container.ts',
};

const NOT_FOUND = undefined;

const matchFirst = (pattern) => (content) => content.match(pattern)?.[1] ?? NOT_FOUND;

const readEnginesNode = (content) => {
  try {
    return JSON.parse(content).engines?.node ?? NOT_FOUND;
  } catch {
    return NOT_FOUND;
  }
};

const readMatchList = (pattern) => (content) =>
  [...content.matchAll(pattern)].map((match) => match[1]);

const readSingleDistinct = (pattern) => (content) => {
  const versionList = [...new Set(readMatchList(pattern)(content))];

  return versionList.length === 1 ? versionList.at(0) : versionList.join(' + ') || NOT_FOUND;
};

const NODE_DOCKER_IMAGE_PATTERN = /^FROM\s+node:(\S+?)-alpine\b/gmu;
const POSTGRES_COMPOSE_IMAGE_PATTERN = /^\s*image:\s*['"]?postgres:([^\s'"]+)/gmu;

export const CHECK_LIST = [
  {
    name: 'Node',
    sourceList: [
      { path: SOURCE_PATH.NVMRC, read: (content) => content.trim() || NOT_FOUND },
      { path: SOURCE_PATH.ROOT_PACKAGE, label: 'engines.node', read: readEnginesNode },
      {
        path: SOURCE_PATH.ENV_VERSIONS_ACTION,
        label: 'node_version output',
        read: matchFirst(/node_version:[\s\S]*?value:\s*['"]?([^\s'"]+)/u),
      },
      {
        path: SOURCE_PATH.API_DOCKERFILE,
        label: 'FROM node:<v>-alpine',
        read: readSingleDistinct(NODE_DOCKER_IMAGE_PATTERN),
      },
      {
        path: SOURCE_PATH.WEB_DOCKERFILE,
        label: 'FROM node:<v>-alpine',
        read: readSingleDistinct(NODE_DOCKER_IMAGE_PATTERN),
      },
    ],
  },
  {
    name: 'Playwright',
    sourceList: [
      {
        path: SOURCE_PATH.WORKSPACE,
        label: 'catalog @playwright/test',
        read: matchFirst(/^\s*['"]?@playwright\/test['"]?:\s*['"]?([^\s'"]+)/mu),
      },
      {
        path: SOURCE_PATH.E2E_COMPOSE,
        label: 'playwright image tag',
        read: matchFirst(/mcr\.microsoft\.com\/playwright:v([^\s'"-]+)-/u),
      },
      {
        path: SOURCE_PATH.E2E_COMPOSE,
        label: 'playwright@<v> run-server',
        read: matchFirst(/['"]playwright@([^\s'"]+)['"]/u),
      },
    ],
  },
  {
    name: 'Postgres',
    sourceList: [
      {
        path: SOURCE_PATH.DOCKER_COMPOSE,
        label: 'postgres image tag',
        read: readSingleDistinct(POSTGRES_COMPOSE_IMAGE_PATTERN),
      },
      {
        path: SOURCE_PATH.E2E_COMPOSE,
        label: 'postgres image tag',
        read: readSingleDistinct(POSTGRES_COMPOSE_IMAGE_PATTERN),
      },
      {
        path: SOURCE_PATH.POSTGRES_CONTAINER,
        label: 'Testcontainers image (alpine suffix dropped)',
        read: matchFirst(/['"]postgres:([^\s'"]+?)(?:-alpine)?['"]/u),
      },
    ],
  },
];

export const getCheckResult = ({ name, sourceList }, readFile) => {
  const foundList = sourceList.map(({ path, label, read }) => {
    let version = NOT_FOUND;

    try {
      version = read(readFile(path));
    } catch {
      version = NOT_FOUND;
    }

    return { path, label, version };
  });
  const versionSet = new Set(foundList.map(({ version }) => version));
  const ok = !versionSet.has(NOT_FOUND) && versionSet.size === 1;

  return { name, ok, foundList };
};

export const checkPinnedVersions = (readFile) => {
  const resultList = CHECK_LIST.map((check) => getCheckResult(check, readFile));

  return { ok: resultList.every((result) => result.ok), resultList };
};

export const formatReport = ({ ok, resultList }) => {
  const lineList = resultList.flatMap(({ name, ok: checkOk, foundList }) => [
    `${checkOk ? 'ok  ' : 'FAIL'}  ${name}`,
    ...foundList.map(({ path, label, version }) => {
      const source = label === undefined ? path : `${path} (${label})`;

      return `        ${(version ?? 'NOT FOUND').padEnd(12)}${source}`;
    }),
  ]);
  const summary = ok
    ? 'check-pinned-versions: every pinned version agrees'
    : 'check-pinned-versions: pinned versions diverge; bump every place listed above in one change';

  return [...lineList, summary].join('\n');
};

export const main = (root = REPO_ROOT) => {
  const result = checkPinnedVersions((path) => readFileSync(resolve(root, path), 'utf8'));
  stdout.write(`${formatReport(result)}\n`);

  return result.ok ? 0 : 1;
};

if (argv[1] !== undefined && import.meta.url === pathToFileURL(argv[1]).href) {
  exit(main());
}
