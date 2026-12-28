import { existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execPath } from 'node:process';

import { addWorktree } from './add-worktree.mjs';
import { runStep } from './child-process.mjs';

export const BASE_BRANCH = 'main';
export const BASE_REF = `origin/${BASE_BRANCH}`;
export const INSTALL_COMMAND = ['pnpm', 'install', '--frozen-lockfile'];
export const INSTALL_TIMEOUT_MS = 600_000;

const GIT_TIMEOUT_MS = 120_000;
const CHECK_TIMEOUT_MS = 60_000;
const LOCKFILE_NAME = 'pnpm-lock.yaml';
const LOOP_SCRIPT_PATH = join('scripts', 'afk', 'afk-loop.mjs');
// Written after a finished install, inside `node_modules`, so that it goes away together with it.
const INSTALLED_LOCKFILE_PATH = join('node_modules', '.afk-installed-lockfile');

const readInstalledLockfileId = (runnerPath) => {
  const markerPath = join(runnerPath, INSTALLED_LOCKFILE_PATH);

  return existsSync(markerPath) ? readFileSync(markerPath, 'utf8') : null;
};

const installIfLockfileChanged = async (deps, { runnerPath, lockfileId }) => {
  if (readInstalledLockfileId(runnerPath) === lockfileId) {
    return;
  }

  await runStep(deps, INSTALL_COMMAND, { cwd: runnerPath, timeoutMs: INSTALL_TIMEOUT_MS });
  writeFileSync(join(runnerPath, INSTALLED_LOCKFILE_PATH), lockfileId);
};

// In a directory without its own `.git`, git goes up and works on the main checkout.
const assertOwnWorktree = (topLevelPath, runnerPath) => {
  if (topLevelPath !== realpathSync(runnerPath)) {
    throw new Error(
      `${runnerPath} is not a git worktree: remove the directory, then run git worktree prune`,
    );
  }
};

/*
 * Two loops update at the same time. `--refmap=` keeps the fetch away from the shared ref
 * `origin/main`, which git lets only one process write; `FETCH_HEAD` belongs to one worktree.
 */
export const updateRunnerCheckout = async (deps) => {
  const { mainRoot, runnerPath } = deps.paths;
  const runGit = async (argList) => {
    const output = await runStep(deps, ['git', ...argList], {
      cwd: runnerPath,
      timeoutMs: GIT_TIMEOUT_MS,
    });

    return output.trim();
  };

  if (!existsSync(runnerPath)) {
    await addWorktree(deps, {
      path: runnerPath,
      ref: BASE_REF,
      cwd: mainRoot,
      timeoutMs: GIT_TIMEOUT_MS,
    });
  }

  assertOwnWorktree(await runGit(['rev-parse', '--show-toplevel']), runnerPath);
  await runGit(['fetch', '--refmap=', 'origin', BASE_BRANCH]);
  await runGit(['checkout', '--detach', 'FETCH_HEAD']);
  await installIfLockfileChanged(deps, {
    runnerPath,
    lockfileId: await runGit(['rev-parse', `HEAD:${LOCKFILE_NAME}`]),
  });

  return { sha: await runGit(['rev-parse', 'HEAD']) };
};

export const buildLoopArgList = ({ runnerPath, role, instance, once }) => [
  join(runnerPath, LOOP_SCRIPT_PATH),
  role,
  '--instance',
  String(instance),
  ...(once ? ['--once'] : []),
];

/*
 * Before each tick: the checkout moves to `origin/main`, and a process that runs other code is
 * replaced by the code of the checkout. So a tick never runs old scripts or an old config.
 * `--check` starts the new code once without a tick: code that cannot start or a config that does
 * not match its schema counts as a failed update, and the loop goes on trying.
 */
export const updateRunnerCode = async (deps, { role, instance, once, state, getStopSignal }) => {
  const { sha } = await updateRunnerCheckout(deps);

  if (sha === deps.loadedSha) {
    return;
  }

  const { runnerPath } = deps.paths;
  const argList = buildLoopArgList({ runnerPath, role, instance, once });

  await runStep(deps, [execPath, ...argList, '--check'], {
    cwd: runnerPath,
    timeoutMs: CHECK_TIMEOUT_MS,
  });

  // The new process would not know about the signal.
  if (getStopSignal() === null) {
    deps.replaceProcess({ argList, state });
  }
};
