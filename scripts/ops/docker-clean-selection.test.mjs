import { describe, expect, it } from 'vitest';

import { selectResources } from './docker-clean-selection.mjs';
import {
  normalizeContainer,
  parsePinnedPlaywrightVersion,
  prepareRemovalPlan,
} from './docker-clean.mjs';

const NOW = Date.parse('2026-12-20T12:00:00Z');
const TWO_HOURS_MS = 7_200_000;
const TEN_MINUTES_MS = 600_000;
const REPO_ROOT = '/Users/dev/supertool';
const WORKTREE_ROOT = '/Users/dev/supertool/.claude/worktrees/arch03';
const PINNED_PLAYWRIGHT_VERSION = '1.66.1';

const composeLabels = (project, workingDir) => ({
  'com.docker.compose.project': project,
  ...(workingDir === undefined ? {} : { 'com.docker.compose.project.working_dir': workingDir }),
});

const prepareContainer = (overrides) => ({
  id: `sha-${overrides.name}`,
  image: 'postgres:16',
  imageId: 'sha256:postgres16',
  running: false,
  createdAt: NOW - TWO_HOURS_MS,
  labels: {},
  volumeNameList: [],
  ...overrides,
});

const select = (inventory) =>
  selectResources({
    containerList: [],
    imageList: [],
    volumeList: [],
    networkList: [],
    repoRootList: [REPO_ROOT, WORKTREE_ROOT],
    pinnedPlaywrightVersion: PINNED_PLAYWRIGHT_VERSION,
    now: NOW,
    ...inventory,
  });

const getNameList = (resourceList) => resourceList.map((resource) => resource.name);
const getRefList = (selection) => selection.imageRefList.map((image) => image.ref);

describe('selectResources — Testcontainers containers', () => {
  it('selects a stopped Testcontainers container older than one hour', () => {
    const actual = select({
      containerList: [
        prepareContainer({ name: 'old-stopped', labels: { 'org.testcontainers': 'true' } }),
      ],
    });

    expect(getNameList(actual.containerList)).toEqual(['old-stopped']);
  });

  it('keeps a running Testcontainers container, however old', () => {
    const actual = select({
      containerList: [
        prepareContainer({
          name: 'running',
          running: true,
          labels: { 'org.testcontainers': 'true' },
        }),
      ],
    });

    expect(actual.containerList).toEqual([]);
  });

  it('keeps a stopped Testcontainers container younger than one hour', () => {
    const actual = select({
      containerList: [
        prepareContainer({
          name: 'fresh',
          createdAt: NOW - TEN_MINUTES_MS,
          labels: { 'org.testcontainers': 'true' },
        }),
      ],
    });

    expect(actual.containerList).toEqual([]);
  });

  it('keeps a stopped container without any label of this repo', () => {
    const actual = select({ containerList: [prepareContainer({ name: 'someone-elses-redis' })] });

    expect(actual.containerList).toEqual([]);
  });
});

describe('selectResources — compose projects', () => {
  const E2E_LABELS = composeLabels('supertool-e2e', `${REPO_ROOT}/apps/e2e`);
  const AD_HOC_LABELS = composeLabels('arch03', `${WORKTREE_ROOT}/docker`);
  const FOREIGN_LABELS = composeLabels('docker', '/Users/dev/other-project/docker');
  const DEV_LABELS = composeLabels('supertool', `${REPO_ROOT}/docker`);

  it('selects the stopped e2e stack with its network, volume and built image', () => {
    const actual = select({
      containerList: [prepareContainer({ name: 'supertool-e2e-postgres-1', labels: E2E_LABELS })],
      networkList: [{ id: 'net1', name: 'supertool-e2e_default', labels: E2E_LABELS }],
      volumeList: [{ name: 'supertool-e2e_data', labels: E2E_LABELS }],
      imageList: [
        { id: 'sha256:built', refList: ['supertool-e2e-api:latest'], labels: E2E_LABELS },
      ],
    });

    expect(getNameList(actual.containerList)).toEqual(['supertool-e2e-postgres-1']);
    expect(getNameList(actual.networkList)).toEqual(['supertool-e2e_default']);
    expect(getNameList(actual.volumeList)).toEqual(['supertool-e2e_data']);
    expect(getRefList(actual)).toEqual(['supertool-e2e-api:latest']);
  });

  it('selects an ad-hoc project started from a worktree of this repo', () => {
    const actual = select({
      containerList: [prepareContainer({ name: 'arch03-postgres-1', labels: AD_HOC_LABELS })],
      volumeList: [{ name: 'arch03_postgres-data', labels: composeLabels('arch03') }],
    });

    expect(getNameList(actual.containerList)).toEqual(['arch03-postgres-1']);
    expect(getNameList(actual.volumeList)).toEqual(['arch03_postgres-data']);
  });

  it('keeps every resource of a project that still has a running container', () => {
    const actual = select({
      containerList: [
        prepareContainer({ name: 'supertool-e2e-postgres-1', running: true, labels: E2E_LABELS }),
        prepareContainer({ name: 'supertool-e2e-browser-1', labels: E2E_LABELS }),
      ],
      networkList: [{ id: 'net1', name: 'supertool-e2e_default', labels: E2E_LABELS }],
      volumeList: [{ name: 'supertool-e2e_data', labels: E2E_LABELS }],
    });

    expect(actual.containerList).toEqual([]);
    expect(actual.networkList).toEqual([]);
    expect(actual.volumeList).toEqual([]);
    expect(actual.busyProjectList).toEqual(['supertool-e2e']);
  });

  it('never touches the default dev stack: its containers, network and supertool_postgres-data', () => {
    const actual = select({
      containerList: [prepareContainer({ name: 'supertool-postgres-1', labels: DEV_LABELS })],
      networkList: [{ id: 'net0', name: 'supertool_default', labels: DEV_LABELS }],
      volumeList: [{ name: 'supertool_postgres-data', labels: DEV_LABELS }],
    });

    expect(actual.containerList).toEqual([]);
    expect(actual.networkList).toEqual([]);
    expect(actual.volumeList).toEqual([]);
  });

  it('keeps supertool_postgres-data even when it is asked for by project name', () => {
    const actual = select({
      volumeList: [{ name: 'supertool_postgres-data', labels: DEV_LABELS }],
      onlyProject: 'supertool',
    });

    expect(actual.volumeList).toEqual([]);
  });

  it('never touches a foreign compose project: container, volume and network', () => {
    const actual = select({
      containerList: [prepareContainer({ name: 'docker-redis-1', labels: FOREIGN_LABELS })],
      networkList: [{ id: 'net9', name: 'docker_default', labels: FOREIGN_LABELS }],
      volumeList: [
        { name: 'docker_postgres_data', labels: composeLabels('docker') },
        { name: 'docker_redis_data', labels: composeLabels('docker') },
        { name: '8f4aba67f39e0a83920fae1afa013a650a64500aa55146d848414dad2090a54c', labels: {} },
      ],
    });

    expect(actual.containerList).toEqual([]);
    expect(actual.networkList).toEqual([]);
    expect(actual.volumeList).toEqual([]);
  });

  it('keeps a volume that a remaining container still mounts', () => {
    const actual = select({
      containerList: [
        prepareContainer({
          name: 'foreign-user-of-the-volume',
          running: true,
          volumeNameList: ['supertool-e2e_data'],
        }),
      ],
      volumeList: [{ name: 'supertool-e2e_data', labels: composeLabels('supertool-e2e') }],
    });

    expect(actual.volumeList).toEqual([]);
  });

  it('limits the selection to one named project and leaves everything else', () => {
    const actual = select({
      containerList: [
        prepareContainer({ name: 'dep01-postgres-1', labels: composeLabels('dep01', '/tmp/x') }),
        prepareContainer({ name: 'supertool-e2e-postgres-1', labels: E2E_LABELS }),
        prepareContainer({ name: 'old-stopped', labels: { 'org.testcontainers': 'true' } }),
      ],
      imageList: [
        { id: 'sha256:a', refList: ['dep01-api:latest'], labels: composeLabels('dep01') },
        { id: 'sha256:b', refList: ['supertool-api:latest'], labels: {} },
        { id: 'sha256:c', refList: ['mcr.microsoft.com/playwright:v1.44.1-focal'], labels: {} },
      ],
      onlyProject: 'dep01',
    });

    expect(getNameList(actual.containerList)).toEqual(['dep01-postgres-1']);
    expect(getRefList(actual)).toEqual(['dep01-api:latest']);
  });
});

describe('selectResources — images', () => {
  it('selects Playwright images of other versions and keeps the pinned one', () => {
    const actual = select({
      imageList: [
        { id: 'sha256:new', refList: ['mcr.microsoft.com/playwright:v1.66.1-noble'], labels: {} },
        { id: 'sha256:old', refList: ['mcr.microsoft.com/playwright:v1.58.2-jammy'], labels: {} },
        { id: 'sha256:older', refList: ['mcr.microsoft.com/playwright:v1.44.1-focal'], labels: {} },
      ],
    });

    expect(getRefList(actual)).toEqual([
      'mcr.microsoft.com/playwright:v1.58.2-jammy',
      'mcr.microsoft.com/playwright:v1.44.1-focal',
    ]);
  });

  it('keeps every Playwright image when the pinned version is unknown', () => {
    const actual = select({
      pinnedPlaywrightVersion: undefined,
      imageList: [
        { id: 'sha256:old', refList: ['mcr.microsoft.com/playwright:v1.58.2-jammy'], labels: {} },
      ],
    });

    expect(actual.imageRefList).toEqual([]);
  });

  it('selects supertool-* images that no remaining container uses', () => {
    const actual = select({
      imageList: [
        { id: 'sha256:api', refList: ['supertool-api:latest'], labels: {} },
        { id: 'sha256:web', refList: ['supertool-web:latest'], labels: {} },
      ],
    });

    expect(getRefList(actual)).toEqual(['supertool-api:latest', 'supertool-web:latest']);
  });

  it('keeps an image used by a running container, matched by id or by name', () => {
    const actual = select({
      containerList: [
        prepareContainer({
          name: 'dev-api',
          running: true,
          image: 'supertool-api',
          imageId: 'sha256:other',
        }),
        prepareContainer({
          name: 'old-browser',
          running: true,
          image: 'sha256:old',
          imageId: 'sha256:old',
        }),
      ],
      imageList: [
        { id: 'sha256:api', refList: ['supertool-api:latest'], labels: {} },
        { id: 'sha256:old', refList: ['mcr.microsoft.com/playwright:v1.58.2-jammy'], labels: {} },
      ],
    });

    expect(actual.imageRefList).toEqual([]);
  });

  it('keeps an image used by a stopped container that is not being removed', () => {
    const actual = select({
      containerList: [
        prepareContainer({
          name: 'supertool-api-1',
          imageId: 'sha256:api',
          image: 'supertool-api',
          labels: composeLabels('supertool', `${REPO_ROOT}/docker`),
        }),
      ],
      imageList: [{ id: 'sha256:api', refList: ['supertool-api:latest'], labels: {} }],
    });

    expect(actual.imageRefList).toEqual([]);
  });

  it('never touches foreign images', () => {
    const actual = select({
      imageList: [
        { id: 'sha256:1', refList: ['postgres:16', 'postgres:16-alpine'], labels: {} },
        { id: 'sha256:2', refList: ['redis:7.4.3-alpine'], labels: {} },
        { id: 'sha256:3', refList: ['node:26.15.1-alpine'], labels: {} },
        { id: 'sha256:4', refList: ['testcontainers/ryuk:0.14.0'], labels: {} },
        { id: 'sha256:5', refList: ['rediscommander/redis-commander:latest'], labels: {} },
        { id: 'sha256:6', refList: ['localhost:5000/supertool-api:latest'], labels: {} },
        { id: 'sha256:7', refList: ['other/supertool-web:1'], labels: composeLabels('docker') },
        { id: 'sha256:8', refList: [], labels: {} },
      ],
    });

    expect(actual.imageRefList).toEqual([]);
  });
});

describe('prepareRemovalPlan', () => {
  it('removes containers first, then networks, volumes and images, each by its own identifier', () => {
    const labels = composeLabels('supertool-e2e', `${REPO_ROOT}/apps/e2e`);
    const selection = select({
      containerList: [prepareContainer({ name: 'supertool-e2e-postgres-1', labels })],
      networkList: [{ id: 'net1', name: 'supertool-e2e_default', labels }],
      volumeList: [{ name: 'supertool-e2e_data', labels }],
      imageList: [{ id: 'sha256:built', refList: ['supertool-e2e-api:latest'], labels }],
    });

    const actual = prepareRemovalPlan(selection).map(({ argumentList }) => argumentList.join(' '));

    expect(actual).toEqual([
      'container rm --volumes sha-supertool-e2e-postgres-1',
      'network rm net1',
      'volume rm supertool-e2e_data',
      'image rm supertool-e2e-api:latest',
    ]);
  });
});

describe('normalizeContainer', () => {
  it('reads the fields the selection needs from docker inspect output', () => {
    const actual = normalizeContainer({
      Id: 'abc',
      Name: '/supertool-e2e-postgres-1',
      Image: 'sha256:postgres16',
      Created: '2026-12-20T10:00:00Z',
      State: { Running: true },
      Config: { Image: 'postgres:16', Labels: { 'com.docker.compose.project': 'supertool-e2e' } },
      Mounts: [
        { Type: 'volume', Name: 'supertool-e2e_data' },
        { Type: 'bind', Source: '/tmp' },
      ],
    });

    expect(actual).toEqual({
      id: 'abc',
      name: 'supertool-e2e-postgres-1',
      image: 'postgres:16',
      imageId: 'sha256:postgres16',
      running: true,
      createdAt: Date.parse('2026-12-20T10:00:00Z'),
      labels: { 'com.docker.compose.project': 'supertool-e2e' },
      volumeNameList: ['supertool-e2e_data'],
    });
  });
});

describe('parsePinnedPlaywrightVersion', () => {
  it('reads the catalog entry', () => {
    expect(parsePinnedPlaywrightVersion("catalog:\n  '@playwright/test': 1.66.1\n")).toBe('1.66.1');
  });

  it('returns undefined when the entry is missing', () => {
    expect(parsePinnedPlaywrightVersion('catalog:\n  vitest: 5.1.2\n')).toBeUndefined();
  });
});
