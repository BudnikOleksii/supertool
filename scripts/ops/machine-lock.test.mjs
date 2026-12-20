import { spawn } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execPath, pid } from 'node:process';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { acquireLock, LockTimeoutError, readLockOwner, withLock } from './machine-lock.mjs';

const LOCK_NAME = 'devserver';
const DEAD_PID = 999_999_999;
const LIVE_FOREIGN_PID = 1;
const MODULE_PATH = fileURLToPath(new URL('./machine-lock.mjs', import.meta.url));
const CONTENDER_COUNT = 6;

let lockDir = '';

const prepareClock = () => {
  let current = 0;

  return {
    now: () => current,
    sleep: (ms) => {
      current += ms;

      return Promise.resolve();
    },
  };
};

const checkIsAliveExceptDead = (processId) => processId !== DEAD_PID;

beforeEach(() => {
  lockDir = mkdtempSync(join(tmpdir(), 'machine-lock-'));
});

afterEach(() => {
  rmSync(lockDir, { recursive: true, force: true });
});

describe('acquireLock', () => {
  it('takes a free lock, records the owner and frees it on release', async () => {
    const lock = await acquireLock({ lockDir, name: LOCK_NAME, purpose: 'e2e suite' });

    expect(readLockOwner(lockDir, LOCK_NAME)).toMatchObject({ pid, purpose: 'e2e suite' });

    lock.release();

    expect(readLockOwner(lockDir, LOCK_NAME)).toBeUndefined();
    expect(readdirSync(lockDir)).toEqual([]);
  });

  it('waits while a live process holds the lock and takes it when it is released', async () => {
    const first = await acquireLock({ lockDir, name: LOCK_NAME, purpose: 'first' });
    const waitedForList = [];
    const clock = prepareClock();
    const sleep = async (ms) => {
      await clock.sleep(ms);
      first.release();
    };

    const second = await acquireLock({
      lockDir,
      name: LOCK_NAME,
      purpose: 'second',
      now: clock.now,
      sleep,
      onWait: (owner) => waitedForList.push(owner.purpose),
    });

    expect(waitedForList).toEqual(['first']);
    expect(readLockOwner(lockDir, LOCK_NAME).purpose).toBe('second');
    second.release();
  });

  it('times out with the holder in the message and leaves the lock with its holder', async () => {
    const clock = prepareClock();
    const first = await acquireLock({
      lockDir,
      name: LOCK_NAME,
      purpose: 'first',
      ownerPid: LIVE_FOREIGN_PID,
    });

    const attempt = acquireLock({
      lockDir,
      name: LOCK_NAME,
      purpose: 'second',
      timeoutMs: 5000,
      pollMs: 1000,
      now: clock.now,
      sleep: clock.sleep,
      isProcessAlive: checkIsAliveExceptDead,
    });

    await expect(attempt).rejects.toThrow(LockTimeoutError);
    await expect(attempt).rejects.toThrow(/pid 1 \(first/u);
    expect(readLockOwner(lockDir, LOCK_NAME).purpose).toBe('first');
    first.release();
  });

  it('takes over a lock whose holder process is dead', async () => {
    await acquireLock({ lockDir, name: LOCK_NAME, purpose: 'crashed run', ownerPid: DEAD_PID });
    const clock = prepareClock();

    const lock = await acquireLock({
      lockDir,
      name: LOCK_NAME,
      purpose: 'next run',
      now: clock.now,
      sleep: clock.sleep,
      isProcessAlive: checkIsAliveExceptDead,
    });

    expect(readLockOwner(lockDir, LOCK_NAME).purpose).toBe('next run');
    lock.release();
  });

  it('takes over a lock file with unreadable content', async () => {
    writeFileSync(join(lockDir, `${LOCK_NAME}.lock`), 'not json');
    const clock = prepareClock();

    const lock = await acquireLock({
      lockDir,
      name: LOCK_NAME,
      purpose: 'next run',
      now: clock.now,
      sleep: clock.sleep,
    });

    expect(readLockOwner(lockDir, LOCK_NAME).purpose).toBe('next run');
    lock.release();
  });

  it('does not free a lock that another owner took over in the meantime', async () => {
    const stale = await acquireLock({
      lockDir,
      name: LOCK_NAME,
      purpose: 'stale',
      ownerPid: DEAD_PID,
    });
    const clock = prepareClock();
    const current = await acquireLock({
      lockDir,
      name: LOCK_NAME,
      purpose: 'current',
      now: clock.now,
      sleep: clock.sleep,
      isProcessAlive: checkIsAliveExceptDead,
    });

    stale.release();

    expect(readLockOwner(lockDir, LOCK_NAME).purpose).toBe('current');
    current.release();
  });

  it('keeps separate locks for separate names', async () => {
    const devserver = await acquireLock({ lockDir, name: LOCK_NAME, purpose: 'a' });
    const other = await acquireLock({ lockDir, name: 'other', purpose: 'b' });

    expect(readLockOwner(lockDir, 'other').purpose).toBe('b');
    devserver.release();
    other.release();
  });
});

describe('withLock', () => {
  it('releases the lock when the action throws', async () => {
    const failing = withLock({ lockDir, name: LOCK_NAME, purpose: 'failing' }, () => {
      throw new Error('boom');
    });

    await expect(failing).rejects.toThrow('boom');
    expect(readLockOwner(lockDir, LOCK_NAME)).toBeUndefined();
  });
});

describe('several processes', () => {
  const runContender = (logPath) =>
    new Promise((resolve, reject) => {
      const script = `
        import { appendFileSync } from 'node:fs';
        import { setTimeout as sleep } from 'node:timers/promises';
        import { withLock } from ${JSON.stringify(MODULE_PATH)};
        await withLock(
          { lockDir: ${JSON.stringify(lockDir)}, name: 'devserver', purpose: 'contender', pollMs: 5 },
          async () => {
            appendFileSync(${JSON.stringify(logPath)}, 'enter\\n');
            await sleep(40);
            appendFileSync(${JSON.stringify(logPath)}, 'leave\\n');
          },
        );
      `;
      const child = spawn(execPath, ['--input-type=module', '--eval', script], {
        stdio: 'inherit',
      });
      child.once('error', reject);
      child.once('exit', (code) => (code === 0 ? resolve() : reject(new Error(`exit ${code}`))));
    });

  it('never lets two processes hold the lock at the same time', async () => {
    const logPath = join(lockDir, 'order.log');
    writeFileSync(logPath, '');

    await Promise.all(Array.from({ length: CONTENDER_COUNT }, () => runContender(logPath)));

    const eventList = readFileSync(logPath, 'utf8').trim().split('\n');
    const expectedEventList = Array.from({ length: CONTENDER_COUNT }, () => [
      'enter',
      'leave',
    ]).flat();

    expect(eventList).toEqual(expectedEventList);
  }, 30_000);
});
