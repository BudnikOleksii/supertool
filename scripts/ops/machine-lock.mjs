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
import { argv, cwd, exit, kill, pid, stderr } from 'node:process';
import { setTimeout as sleepFor } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

export const DEVSERVER_LOCK_NAME = 'devserver';
export const LOCK_DIR_NAME = 'supertool-locks';
export const DEFAULT_LOCK_TIMEOUT_MS = 1_800_000;

const DEFAULT_POLL_MS = 2000;
const TAKEOVER_GUARD_MAX_AGE_MS = 10_000;
const TAKEOVER_RETRY_MS = 25;
const SIGNAL_EXIT_CODE_BASE = 128;
const ERROR_CODE = { EXISTS: 'EEXIST', MISSING: 'ENOENT', NO_PERMISSION: 'EPERM' };

export class LockTimeoutError extends Error {
  constructor({ name, owner, timeoutMs }) {
    super(
      `lock "${name}" is still held by pid ${owner?.pid ?? 'unknown'} (${owner?.purpose ?? 'unknown purpose'}, ${owner?.cwd ?? 'unknown directory'}) after ${Math.round(timeoutMs / 1000)} s`,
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
    kill(processId, 0);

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

const takeOverStaleLock = ({ lockDir, name, staleOwner, isProcessAlive, now }) => {
  const lockPath = getLockPath(lockDir, name);
  const guardPath = `${lockPath}.takeover`;

  try {
    mkdirSync(guardPath);
  } catch (error) {
    if (error.code !== ERROR_CODE.EXISTS) {
      throw error;
    }

    removeAbandonedTakeoverGuard(guardPath, now);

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

  const owner = {
    pid: ownerPid,
    token: randomUUID(),
    purpose,
    cwd: cwd(),
    acquiredAt: new Date(now()).toISOString(),
  };
  const deadline = now() + timeoutMs;
  let announcedToken = '';

  for (;;) {
    if (tryCreateLock({ lockDir, name, owner })) {
      return { owner, release: () => releaseLock({ lockDir, name, token: owner.token }) };
    }

    const currentOwner = readLockOwner(lockDir, name);

    if (currentOwner !== undefined && checkIsStale(currentOwner, isProcessAlive)) {
      takeOverStaleLock({ lockDir, name, staleOwner: currentOwner, isProcessAlive, now });
      await sleep(TAKEOVER_RETRY_MS);
    } else if (currentOwner !== undefined) {
      if (now() >= deadline) {
        throw new LockTimeoutError({ name, owner: currentOwner, timeoutMs });
      }

      if (announcedToken !== currentOwner.token) {
        announcedToken = currentOwner.token;
        onWait(currentOwner);
      }

      await sleep(pollMs);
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
        resolve(1);
      });
      child.on('exit', (code, signal) =>
        resolve(code ?? SIGNAL_EXIT_CODE_BASE + (signal === 'SIGINT' ? 2 : 15)),
      );
    });
  } finally {
    lock.release();
  }
};

export const main = async (argumentList) => {
  const [action, name, separator, ...commandList] = argumentList;

  if (action === 'status' && name !== undefined) {
    const owner = readLockOwner(getSharedLockDir(), name);
    process.stdout.write(
      owner === undefined ? `lock "${name}" is free\n` : `${JSON.stringify(owner, null, 2)}\n`,
    );

    return 0;
  }

  if (action === 'run' && name !== undefined && separator === '--' && commandList.length > 0) {
    try {
      return await runCommandUnderLock({ name, commandList });
    } catch (error) {
      stderr.write(`${error.message}\n`);

      return 1;
    }
  }

  stderr.write(`${USAGE}\n`);

  return 1;
};

if (argv[1] !== undefined && import.meta.url === pathToFileURL(argv[1]).href) {
  exit(await main(argv.slice(2)));
}
