import { describe, expect, it } from 'vitest';

import {
  checkPinnedVersions,
  formatReport,
  main,
  REPO_ROOT,
  SOURCE_PATH,
} from './check-pinned-versions.mjs';

const prepareDockerfile = (nodeVersion) =>
  `FROM node:${nodeVersion}-alpine AS base\nRUN apk add --no-cache libc6-compat\nFROM base AS runner\n`;

const prepareE2eCompose = ({ postgres = '16.16', image = '1.66.1', runServer = '1.66.1' } = {}) =>
  [
    'services:',
    '  postgres:',
    `    image: postgres:${postgres}`,
    '  browser:',
    `    image: mcr.microsoft.com/playwright:v${image}-noble`,
    `    command: ['npx', '--yes', 'playwright@${runServer}', 'run-server']`,
    '',
  ].join('\n');

const prepareFileMap = (overrideMap = {}) => ({
  [SOURCE_PATH.NVMRC]: '26.15.1\n',
  [SOURCE_PATH.ROOT_PACKAGE]: JSON.stringify({ engines: { node: '26.15.1', pnpm: '12.30.1' } }),
  [SOURCE_PATH.ENV_VERSIONS_ACTION]:
    'outputs:\n  node_version:\n    description: The version\n    value: 26.15.1\n',
  [SOURCE_PATH.API_DOCKERFILE]: prepareDockerfile('26.15.1'),
  [SOURCE_PATH.WEB_DOCKERFILE]: prepareDockerfile('26.15.1'),
  [SOURCE_PATH.WORKSPACE]: "catalog:\n  '@playwright/test': 1.66.1\n  '@types/node': 26.6.12\n",
  [SOURCE_PATH.DOCKER_COMPOSE]: 'services:\n  postgres:\n    image: postgres:16.16\n',
  [SOURCE_PATH.E2E_COMPOSE]: prepareE2eCompose(),
  [SOURCE_PATH.POSTGRES_CONTAINER]: "const POSTGRES_IMAGE = 'postgres:16.16-alpine';\n",
  ...overrideMap,
});

const prepareReadFile = (fileMap) => (path) => {
  if (fileMap[path] === undefined) {
    throw new Error(`ENOENT: ${path}`);
  }

  return fileMap[path];
};

const runCheck = (overrideMap) => checkPinnedVersions(prepareReadFile(prepareFileMap(overrideMap)));

const getFailedNameList = (result) =>
  result.resultList.filter((check) => !check.ok).map(({ name }) => name);

describe('checkPinnedVersions', () => {
  it('passes when every pin agrees', () => {
    const actual = runCheck({});

    expect(actual.ok).toBe(true);
    expect(getFailedNameList(actual)).toEqual([]);
  });

  it.each([
    [SOURCE_PATH.NVMRC, '26.16.0\n'],
    [SOURCE_PATH.ROOT_PACKAGE, JSON.stringify({ engines: { node: '26.16.0' } })],
    [SOURCE_PATH.ENV_VERSIONS_ACTION, 'outputs:\n  node_version:\n    value: 26.16.0\n'],
    [SOURCE_PATH.API_DOCKERFILE, prepareDockerfile('26.16.0')],
    [SOURCE_PATH.WEB_DOCKERFILE, prepareDockerfile('26.16.0')],
  ])('fails the Node check when only %s moves', (path, content) => {
    expect(getFailedNameList(runCheck({ [path]: content }))).toEqual(['Node']);
  });

  it('fails the Node check when the two stages of one Dockerfile disagree', () => {
    const actual = runCheck({
      [SOURCE_PATH.API_DOCKERFILE]: `${prepareDockerfile('26.15.1')}FROM node:26.16.0-alpine AS extra\n`,
    });

    expect(getFailedNameList(actual)).toEqual(['Node']);
  });

  it('fails the Playwright check when only the catalog entry moves', () => {
    const actual = runCheck({
      [SOURCE_PATH.WORKSPACE]: "catalog:\n  '@playwright/test': 1.67.0\n",
    });

    expect(getFailedNameList(actual)).toEqual(['Playwright']);
  });

  it.each([{ image: '1.67.0' }, { runServer: '1.67.0' }])(
    'fails the Playwright check when the e2e compose file moves one place (%o)',
    (composeOverride) => {
      const actual = runCheck({ [SOURCE_PATH.E2E_COMPOSE]: prepareE2eCompose(composeOverride) });

      expect(getFailedNameList(actual)).toEqual(['Playwright']);
    },
  );

  it('fails the Postgres check when only one compose file moves', () => {
    const actual = runCheck({
      [SOURCE_PATH.E2E_COMPOSE]: prepareE2eCompose({ postgres: '16.17' }),
    });

    expect(getFailedNameList(actual)).toEqual(['Postgres']);
  });

  it('fails the Postgres check when only the Testcontainers image moves', () => {
    const actual = runCheck({
      [SOURCE_PATH.POSTGRES_CONTAINER]: "const POSTGRES_IMAGE = 'postgres:16.17-alpine';\n",
    });

    expect(getFailedNameList(actual)).toEqual(['Postgres']);
  });

  it('compares the Testcontainers tag without its alpine suffix', () => {
    const actual = runCheck({
      [SOURCE_PATH.POSTGRES_CONTAINER]: "const POSTGRES_IMAGE = 'postgres:16.16';\n",
    });

    expect(actual.ok).toBe(true);
  });

  it('fails when a pin cannot be found or a file is missing', () => {
    const fileMap = prepareFileMap({ [SOURCE_PATH.DOCKER_COMPOSE]: 'services: {}\n' });
    delete fileMap[SOURCE_PATH.NVMRC];
    const actual = checkPinnedVersions(prepareReadFile(fileMap));

    expect(getFailedNameList(actual)).toEqual(['Node', 'Postgres']);
    expect(formatReport(actual)).toContain('NOT FOUND');
  });
});

describe('formatReport', () => {
  it('lists every source and ends with a failing summary when a check fails', () => {
    const report = formatReport(runCheck({ [SOURCE_PATH.NVMRC]: '26.16.0\n' }));

    expect(report).toContain('FAIL  Node');
    expect(report).toContain('ok    Postgres');
    expect(report).toContain('26.16.0     .nvmrc');
    expect(report.split('\n').at(-1)).toContain('pinned versions diverge');
  });
});

describe('main', () => {
  it('passes on the repository itself', () => {
    expect(main(REPO_ROOT)).toBe(0);
  });
});
