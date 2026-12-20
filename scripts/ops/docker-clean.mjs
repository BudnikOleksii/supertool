import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { argv, exit, stdout } from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';

import {
  DEFAULT_DEV_PROJECT,
  PROTECTED_VOLUME_NAME_LIST,
  selectResources,
} from './docker-clean-selection.mjs';

const REPO_ROOT = fileURLToPath(new URL('../..', import.meta.url));
const BUILD_CACHE_MAX_AGE = '24h';
const BUILD_CACHE_PRUNE_ARGUMENT_LIST = [
  'builder',
  'prune',
  '--force',
  '--filter',
  `until=${BUILD_CACHE_MAX_AGE}`,
];
const SHORT_ID_LENGTH = 12;
const DIGEST_PREFIX = 'sha256:';
const PLAYWRIGHT_CATALOG_PATTERN = /'@playwright\/test':\s*([\w.-]+)/u;
const WORKTREE_LINE_PREFIX = 'worktree ';

const FLAG = { DRY_RUN: '--dry-run', PROJECT: '--project', SKIP_BUILD_CACHE: '--skip-build-cache' };

const runDocker = (argumentList) =>
  execFileSync('docker', argumentList, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    maxBuffer: Number.MAX_SAFE_INTEGER,
  });

const inspectAll = ({ listArgumentList, inspectArgumentList }) => {
  const idList = [
    ...new Set(
      runDocker(listArgumentList)
        .split('\n')
        .filter((id) => id !== ''),
    ),
  ];

  if (idList.length === 0) {
    return [];
  }

  return JSON.parse(runDocker([...inspectArgumentList, ...idList]));
};

export const normalizeContainer = (raw) => ({
  id: raw.Id,
  name: raw.Name.replace(/^\//u, ''),
  image: raw.Config?.Image ?? '',
  imageId: raw.Image,
  running: raw.State?.Running === true,
  createdAt: Date.parse(raw.Created),
  labels: raw.Config?.Labels ?? {},
  volumeNameList: (raw.Mounts ?? [])
    .filter((mount) => mount.Type === 'volume')
    .map((mount) => mount.Name),
});

export const normalizeImage = (raw) => ({
  id: raw.Id,
  refList: raw.RepoTags ?? [],
  labels: raw.Config?.Labels ?? {},
});

export const normalizeVolume = (raw) => ({ name: raw.Name, labels: raw.Labels ?? {} });

export const normalizeNetwork = (raw) => ({
  id: raw.Id,
  name: raw.Name,
  labels: raw.Labels ?? {},
});

const readInventory = () => ({
  containerList: inspectAll({
    listArgumentList: ['container', 'ls', '--all', '--quiet', '--no-trunc'],
    inspectArgumentList: ['container', 'inspect'],
  }).map(normalizeContainer),
  imageList: inspectAll({
    listArgumentList: ['image', 'ls', '--quiet', '--no-trunc'],
    inspectArgumentList: ['image', 'inspect'],
  }).map(normalizeImage),
  volumeList: inspectAll({
    listArgumentList: ['volume', 'ls', '--quiet'],
    inspectArgumentList: ['volume', 'inspect'],
  }).map(normalizeVolume),
  networkList: inspectAll({
    listArgumentList: ['network', 'ls', '--quiet', '--no-trunc'],
    inspectArgumentList: ['network', 'inspect'],
  }).map(normalizeNetwork),
});

const getRepoRootList = () => {
  const run = (argumentList) =>
    execFileSync('git', argumentList, { cwd: REPO_ROOT, encoding: 'utf8' }).trim();
  const mainRoot = dirname(run(['rev-parse', '--path-format=absolute', '--git-common-dir']));
  const worktreeRootList = run(['worktree', 'list', '--porcelain'])
    .split('\n')
    .filter((line) => line.startsWith(WORKTREE_LINE_PREFIX))
    .map((line) => line.slice(WORKTREE_LINE_PREFIX.length));

  return [...new Set([mainRoot, ...worktreeRootList])];
};

export const parsePinnedPlaywrightVersion = (workspaceYaml) =>
  PLAYWRIGHT_CATALOG_PATTERN.exec(workspaceYaml)?.at(1);

const getShortId = (id) => id.replace(DIGEST_PREFIX, '').slice(0, SHORT_ID_LENGTH);

export const prepareRemovalPlan = (selection) => [
  ...selection.containerList.map(({ id, name, reason }) => ({
    kind: 'container',
    label: `${name} (${getShortId(id)})`,
    reason,
    argumentList: ['container', 'rm', '--volumes', id],
  })),
  ...selection.networkList.map(({ id, name, reason }) => ({
    kind: 'network',
    label: name,
    reason,
    argumentList: ['network', 'rm', id],
  })),
  ...selection.volumeList.map(({ name, reason }) => ({
    kind: 'volume',
    label: name,
    reason,
    argumentList: ['volume', 'rm', name],
  })),
  ...selection.imageRefList.map(({ id, ref, reason }) => ({
    kind: 'image',
    label: `${ref} (${getShortId(id)})`,
    reason,
    argumentList: ['image', 'rm', ref],
  })),
];

const write = (message) => stdout.write(`${message}\n`);

const getBuildCacheSummary = () => {
  try {
    const row = runDocker(['system', 'df', '--format', '{{.Type}}\t{{.Size}}\t{{.Reclaimable}}'])
      .split('\n')
      .map((line) => line.split('\t'))
      .find(([type]) => type === 'Build Cache');

    return row === undefined ? 'size unknown' : `${row[1]} in total, ${row[2]} reclaimable`;
  } catch {
    return 'size unknown';
  }
};

const removeAll = (planList) =>
  planList.filter(({ kind, label, argumentList }) => {
    const result = spawnSync('docker', argumentList, { encoding: 'utf8' });

    if (result.status === 0) {
      write(`removed ${kind}  ${label}`);

      return false;
    }

    write(`FAILED  ${kind}  ${label}: ${result.stderr.trim()}`);

    return true;
  });

const getFlagValue = (argumentList, flag) => {
  const index = argumentList.indexOf(flag);

  return index === -1 ? undefined : argumentList.at(index + 1);
};

export const main = (argumentList) => {
  const dryRun = argumentList.includes(FLAG.DRY_RUN);
  const onlyProject = getFlagValue(argumentList, FLAG.PROJECT);
  const pruneBuildCache =
    onlyProject === undefined && !argumentList.includes(FLAG.SKIP_BUILD_CACHE);

  if (onlyProject === DEFAULT_DEV_PROJECT) {
    write(`docker:clean never removes the default dev stack "${DEFAULT_DEV_PROJECT}"`);

    return 1;
  }

  if (spawnSync('docker', ['info'], { stdio: 'ignore' }).status !== 0) {
    write('docker:clean: Docker is not running');

    return 1;
  }

  const inventory = readInventory();
  const selection = selectResources({
    ...inventory,
    repoRootList: getRepoRootList(),
    pinnedPlaywrightVersion: parsePinnedPlaywrightVersion(
      readFileSync(join(REPO_ROOT, 'pnpm-workspace.yaml'), 'utf8'),
    ),
    now: Date.now(),
    onlyProject,
  });
  const planList = prepareRemovalPlan(selection);
  const runningCount = inventory.containerList.filter((container) => container.running).length;

  write(dryRun ? 'docker:clean --dry-run: nothing is removed' : 'docker:clean');
  write(
    `never touched: compose project "${DEFAULT_DEV_PROJECT}", volume ${PROTECTED_VOLUME_NAME_LIST.join(', ')}, ${runningCount} running container(s), anything not created by this repo`,
  );
  selection.busyProjectList.forEach((project) =>
    write(`skipped compose project ${project}: it has running containers (stop it first)`),
  );

  if (dryRun) {
    planList.forEach(({ kind, label, reason }) =>
      write(`would remove ${kind}  ${label}: ${reason}`),
    );

    if (pruneBuildCache) {
      write(
        `would run docker ${BUILD_CACHE_PRUNE_ARGUMENT_LIST.join(' ')} (machine-wide build cache: ${getBuildCacheSummary()})`,
      );
    }

    write(`${planList.length} resource(s) would be removed`);

    return 0;
  }

  const failedList = removeAll(planList);

  if (pruneBuildCache) {
    const result = spawnSync('docker', BUILD_CACHE_PRUNE_ARGUMENT_LIST, { encoding: 'utf8' });
    write(
      `build cache older than ${BUILD_CACHE_MAX_AGE}: ${result.stdout.trim().split('\n').at(-1)}`,
    );
  }

  write(`${planList.length - failedList.length} resource(s) removed, ${failedList.length} failed`);

  return failedList.length === 0 ? 0 : 1;
};

if (argv[1] !== undefined && import.meta.url === pathToFileURL(argv[1]).href) {
  exit(main(argv.slice(2)));
}
