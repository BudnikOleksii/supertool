import { execFileSync, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import {
  linkSync,
  mkdirSync,
  readFileSync,
  rmdirSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import process, { argv, cwd, exit, kill, pid, stderr, stdout } from 'node:process';
import { setTimeout as sleepFor } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

import { EMPTY_LENGTH, EXIT_CODE, JSON_INDENT } from './changed-areas.mjs';

export const DEVSERVER_LOCK_NAME = 'devserver';
export const LOCK_DIR_NAME = 'supertool-locks';
export const DEFAULT_LOCK_TIMEOUT_MS = 1_800_000;
export const MS_PER_SECOND = 1000;

const DEFAULT_POLL_MS = 2000;
const TAKEOVER_GUARD_MAX_AGE_MS = 10_000;
const TAKEOVER_RETRY_MS = 25;
const SIGNAL_EXIT_CODE_BASE = 128;
const SIGNAL_NUMBER = { SIGINT: 2, SIGTERM: 15 };
const EXISTENCE_PROBE_SIGNAL = 0;
const ERROR_CODE = { EXISTS: 'EEXIST', MISSING: 'ENOENT', NO_PERMISSION: 'EPERM' };

export class LockTimeoutError extends Error {
  constructor({ name, owner, timeoutMs }) {
    super(
      `lock "${name}" is still held by pid ${owner?.pid ?? 'unknown'} (${owner?.purpose ?? 'unknown purpose'}, ${owner?.cwd ?? 'unknown directory'}) after ${Math.round(timeoutMs / MS_PER_SECOND)} s`,
    );
    this.name = 'LockTimeoutError';
    this.owner = owner;
  }
}

export const getSharedLockDir = (workingDir = cwd()) => {
  const gitCommonDir = execFileSync(
    'git',
    ['rev-parse', '--path-format=absolute', '--git-common-dir'],
    { cwd: workingDir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  ).trim();

  return join(gitCommonDir, LOCK_DIR_NAME);
};

export const checkIsProcessAlive = (processId) => {
  try {
    kill(processId, EXISTENCE_PROBE_SIGNAL);

    return true;
  } catch (error) {
    return error.code === ERROR_CODE.NO_PERMISSION;
  }
};

const getLockPath = (lockDir, name) => join(lockDir, `${name}.lock`);

export const readLockOwner = (lockDir, name) => {
  try {
    const owner = JSON.parse(readFileSync(getLockPath(lockDir, name), 'utf8'));

    return Number.isInteger(owner?.pid) && typeof owner?.token === 'string' ? owner : { token: '' };
  } catch (error) {
    if (error.code === ERROR_CODE.MISSING) {
      return undefined;
    }

    return { token: '' };
  }
};

const tryCreateLock = ({ lockDir, name, owner }) => {
  const lockPath = getLockPath(lockDir, name);
  const draftPath = `${lockPath}.${owner.token}.draft`;
  writeFileSync(draftPath, JSON.stringify(owner));

  try {
    linkSync(draftPath, lockPath);

    return true;
  } catch (error) {
    if (error.code === ERROR_CODE.EXISTS) {
      return false;
    }

    throw error;
  } finally {
    unlinkSync(draftPath);
  }
};

const checkIsStale = (owner, isProcessAlive) =>
  !Number.isInteger(owner.pid) || !isProcessAlive(owner.pid);

const removeAbandonedTakeoverGuard = (guardPath, now) => {
  try {
    if (now() - statSync(guardPath).mtimeMs > TAKEOVER_GUARD_MAX_AGE_MS) {
      rmdirSync(guardPath);
    }
  } catch (error) {
    if (error.code !== ERROR_CODE.MISSING) {
      throw error;
    }
  }
};

const tryCreateTakeoverGuard = (guardPath, now) => {
  try {
    mkdirSync(guardPath);

    return true;
  } catch (error) {
    if (error.code !== ERROR_CODE.EXISTS) {
      throw error;
    }

    removeAbandonedTakeoverGuard(guardPath, now);

    return false;
  }
};

const takeOverStaleLock = ({ lockDir, name, staleOwner, isProcessAlive, now }) => {
  const lockPath = getLockPath(lockDir, name);
  const guardPath = `${lockPath}.takeover`;

  if (!tryCreateTakeoverGuard(guardPath, now)) {
    return;
  }

  try {
    const currentOwner = readLockOwner(lockDir, name);
    const unchanged = currentOwner !== undefined && currentOwner.token === staleOwner.token;

    if (unchanged && checkIsStale(currentOwner, isProcessAlive)) {
      unlinkSync(lockPath);
    }
  } finally {
    rmdirSync(guardPath);
  }
};

const releaseLock = ({ lockDir, name, token }) => {
  const owner = readLockOwner(lockDir, name);

  if (owner?.token === token) {
    unlinkSync(getLockPath(lockDir, name));
  }
};

const prepareLockOwner = ({ ownerPid, purpose, now }) => ({
  pid: ownerPid,
  token: randomUUID(),
  purpose,
  cwd: cwd(),
  acquiredAt: new Date(now()).toISOString(),
});

const announceWait = (wait, currentOwner) => {
  if (wait.announcedToken !== currentOwner.token) {
    wait.announcedToken = currentOwner.token;
    wait.onWait(currentOwner);
  }
};

const getRetryDelayMs = ({ currentOwner, wait, lockDir, name, isProcessAlive, now }) => {
  if (currentOwner === undefined) {
    return undefined;
  }

  if (checkIsStale(currentOwner, isProcessAlive)) {
    takeOverStaleLock({ lockDir, name, staleOwner: currentOwner, isProcessAlive, now });

    return TAKEOVER_RETRY_MS;
  }

  if (now() >= wait.deadline) {
    throw new LockTimeoutError({ name, owner: currentOwner, timeoutMs: wait.timeoutMs });
  }

  announceWait(wait, currentOwner);

  return wait.pollMs;
};

export const acquireLock = async ({
  lockDir,
  name,
  purpose,
  timeoutMs = DEFAULT_LOCK_TIMEOUT_MS,
  pollMs = DEFAULT_POLL_MS,
  onWait = () => {},
  isProcessAlive = checkIsProcessAlive,
  now = Date.now,
  sleep = sleepFor,
  ownerPid = pid,
}) => {
  mkdirSync(lockDir, { recursive: true });

  const owner = prepareLockOwner({ ownerPid, purpose, now });
  const wait = { deadline: now() + timeoutMs, timeoutMs, pollMs, onWait, announcedToken: '' };

  for (;;) {
    if (tryCreateLock({ lockDir, name, owner })) {
      return { owner, release: () => releaseLock({ lockDir, name, token: owner.token }) };
    }

    const currentOwner = readLockOwner(lockDir, name);
    const retryDelayMs = getRetryDelayMs({
      currentOwner,
      wait,
      lockDir,
      name,
      isProcessAlive,
      now,
    });

    if (retryDelayMs !== undefined) {
      await sleep(retryDelayMs);
    }
  }
};

export const withLock = async (options, action) => {
  const lock = await acquireLock(options);

  try {
    return await action(lock);
  } finally {
    lock.release();
  }
};

const USAGE =
  'usage: node scripts/ops/machine-lock.mjs status <name> | run <name> -- <command> [args…]';

const runCommandUnderLock = async ({ name, commandList }) => {
  const [command, ...argumentList] = commandList;
  const lock = await acquireLock({
    lockDir: getSharedLockDir(),
    name,
    purpose: commandList.join(' '),
    onWait: (owner) =>
      stderr.write(
        `lock "${name}": waiting for pid ${owner.pid} (${owner.purpose}, ${owner.cwd})\n`,
      ),
  });

  try {
    return await new Promise((resolve) => {
      const child = spawn(command, argumentList, { stdio: 'inherit' });
      const forwardSignal = (signal) => child.kill(signal);
      process.on('SIGINT', () => {});
      process.on('SIGTERM', forwardSignal);
      process.on('SIGHUP', forwardSignal);
      child.on('error', (error) => {
        stderr.write(`lock "${name}": could not start ${command}: ${error.message}\n`);
        resolve(EXIT_CODE.FAILURE);
      });
      child.on('exit', (code, signal) =>
        resolve(
          code ??
            SIGNAL_EXIT_CODE_BASE +
              (signal === 'SIGINT' ? SIGNAL_NUMBER.SIGINT : SIGNAL_NUMBER.SIGTERM),
        ),
      );
    });
  } finally {
    lock.release();
  }
};

const writeStatus = (name) => {
  const owner = readLockOwner(getSharedLockDir(), name);
  stdout.write(
    owner === undefined
      ? `lock "${name}" is free\n`
      : `${JSON.stringify(owner, null, JSON_INDENT)}\n`,
  );

  return EXIT_CODE.OK;
};

const runCommand = async ({ name, commandList }) => {
  try {
    return await runCommandUnderLock({ name, commandList });
  } catch (error) {
    stderr.write(`${error.message}\n`);

    return EXIT_CODE.FAILURE;
  }
};

export const main = async (argumentList) => {
  const [action, name, separator, ...commandList] = argumentList;

  if (action === 'status' && name !== undefined) {
    return writeStatus(name);
  }

  const hasCommand = separator === '--' && commandList.length > EMPTY_LENGTH;

  if (action === 'run' && name !== undefined && hasCommand) {
    return await runCommand({ name, commandList });
  }

  stderr.write(`${USAGE}\n`);

  return EXIT_CODE.FAILURE;
};

const [, scriptPath, ...scriptArgumentList] = argv;

if (scriptPath !== undefined && import.meta.url === pathToFileURL(scriptPath).href) {
  exit(await main(scriptArgumentList));
}
