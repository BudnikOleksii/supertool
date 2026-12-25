import { spawnSync } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { afterAll, describe, expect, it, vi } from 'vitest';

import { listenForStopSignal, STOP_REASON } from './afk-loop.mjs';
import { runChildProcess } from './child-process.mjs';
import { EXIT_CODE } from './cli.mjs';
import { updateRunnerCheckout, updateRunnerCode } from './runner-checkout.mjs';
import {
  createLoopRepository,
  LOOP_AGENT,
  PNPM_SOURCE,
  writeLockOfPid,
} from './testing/loop-repository.mjs';

const TEST_TIMEOUT_MS = 30_000;
const WAIT_OPTIONS = { timeout: TEST_TIMEOUT_MS, interval: 50 };
const SIGTERM_EXIT_CODE = 143;
const HANGING_CLAUDE = 'setTimeout(() => {}, 60000);';

const repositoryList = [];

const createRepository = (options) => {
  const repository = createLoopRepository(options);

  repositoryList.push(repository);

  return repository;
};

// After all of them: the tests run at the same time.
afterAll(() => {
  for (const repository of repositoryList) {
    repository.remove();
  }
});

const createUpdate = ({ mainDir, runnerDir, env }) => {
  const deps = {
    paths: { mainRoot: mainDir, runnerPath: runnerDir },
    runProcess: (call) => runChildProcess({ ...call, env }),
  };

  return () => updateRunnerCheckout(deps);
};

describe.concurrent('updateRunnerCheckout (#261)', { timeout: TEST_TIMEOUT_MS }, () => {
  it('follows main of origin and never touches the main checkout', async () => {
    const repository = createRepository();
    const { git, mainDir, runnerDir } = repository;
    const update = createUpdate(repository);
    const firstSha = git(mainDir, 'rev-parse', 'HEAD');

    await update();

    const secondSha = repository.commitFile('new.txt', 'new\n');

    expect(await update()).toEqual({ sha: secondSha });
    expect(readFileSync(join(runnerDir, 'new.txt'), 'utf8')).toBe('new\n');
    expect(git(mainDir, 'rev-parse', 'HEAD')).toBe(firstSha);
    expect(git(mainDir, 'status', '--porcelain')).toBe('');
  });

  it('leaves the shared ref origin/main alone, which another loop may be writing', async () => {
    const repository = createRepository();
    const { git, mainDir } = repository;
    const firstSha = git(mainDir, 'rev-parse', 'origin/main');

    repository.commitFile('new.txt', 'new\n');
    await createUpdate(repository)();

    expect(git(mainDir, 'rev-parse', 'origin/main')).toBe(firstSha);
  });

  it('installs only when the lockfile changed', async () => {
    const repository = createRepository();
    const update = createUpdate(repository);

    await update();
    repository.commitFile('new.txt', 'new\n');
    await update();
    expect(repository.listCalls('pnpm')).toHaveLength(1);

    repository.commitFile('pnpm-lock.yaml', 'second\n');
    await update();
    expect(repository.listCalls('pnpm')).toHaveLength(2);
  });

  it('installs again after a failed install, though the lockfile stays the same', async () => {
    const repository = createRepository();
    const update = createUpdate(repository);

    repository.writeCommand('pnpm', 'process.exit(1);');
    await expect(update()).rejects.toThrow('pnpm install --frozen-lockfile exited with 1');

    repository.writeCommand('pnpm', PNPM_SOURCE);
    await update();
    await update();
    expect(repository.listCalls('pnpm')).toHaveLength(2);
  });

  it('fails in a directory that lost its .git and leaves the main checkout on its branch', async () => {
    const repository = createRepository();
    const { git, mainDir, runnerDir } = repository;
    const update = createUpdate(repository);

    await update();
    rmSync(join(runnerDir, '.git'));

    await expect(update()).rejects.toThrow('is not a git worktree');
    expect(git(mainDir, 'branch', '--show-current')).toBe('main');
  });

  it('fails when origin cannot be reached', async () => {
    const repository = createRepository();
    const update = createUpdate(repository);

    await update();
    rmSync(repository.originDir, { recursive: true });

    await expect(update()).rejects.toThrow(/git fetch .+ exited with 128/);
  });
});

describe('updateRunnerCode (#261)', () => {
  it.for([
    { signal: null, replacementCount: 1 },
    { signal: 'SIGTERM', replacementCount: 0 },
  ])(
    'replaces the process $replacementCount times when the signal is $signal',
    { timeout: TEST_TIMEOUT_MS },
    async ({ signal, replacementCount }) => {
      const { mainDir, runnerDir, env } = createRepository();
      const replaceProcess = vi.fn();
      const deps = {
        paths: { mainRoot: mainDir, runnerPath: runnerDir },
        runProcess: (call) => runChildProcess({ ...call, env }),
        loadedSha: 'old',
        replaceProcess,
      };

      await updateRunnerCode(deps, {
        role: 'researcher',
        instance: 1,
        once: false,
        state: {},
        getStopSignal: () => signal,
      });

      expect(replaceProcess).toHaveBeenCalledTimes(replacementCount);
    },
  );
});

const startHangingLoop = async (repository) => {
  const loop = repository.startLoop();

  await vi.waitFor(() => expect(repository.listCalls('claude')).toHaveLength(1), WAIT_OPTIONS);

  return loop;
};

describe.concurrent('the loop as a process (#261)', { timeout: TEST_TIMEOUT_MS }, () => {
  it('runs the next tick with a config that was merged during the tick, without a restart', async () => {
    const repository = createRepository({
      claudeSource: `
const { execFileSync } = require('node:child_process');
const { readFileSync, writeFileSync } = require('node:fs');
const path = originDir + '/afk.config.json';
const config = JSON.parse(readFileSync(path, 'utf8'));
config.budgets.dailyUsd = 1;
writeFileSync(path, JSON.stringify(config));
execFileSync('git', ['commit', '--quiet', '--all', '--message', 'lower the cap'], { cwd: originDir });
result('AFK-NEXT: continue');`,
    });
    const { child, finished } = repository.startLoop();
    const { exitCode, output } = await finished;

    // The first tick cost 2 USD, so only the cap of the second commit stops the second tick.
    expect(output).toMatchObject({ reason: STOP_REASON.DAILY_CAP, dailyCostUsd: 2, tickCount: 1 });
    expect(exitCode).toBe(EXIT_CODE.REFUSED);
    expect(repository.listCalls('claude')).toMatchObject([{ ppid: child.pid }]);
    expect(repository.readConfig().budgets.dailyUsd).toBeGreaterThan(1);
  });

  it('starts no tick on code that cannot start, and names the problem', async () => {
    const repository = createRepository();
    const { budgets: _budgets, ...config } = repository.readConfig();

    repository.commitConfig(config);

    const { exitCode, output } = await repository.startLoop('--once').finished;

    expect(exitCode).toBe(EXIT_CODE.FAILURE);
    expect(output).toMatchObject({ reason: STOP_REASON.UPDATE_FAILED, tickCount: 0 });
    expect(repository.readLog()[0].broken).toMatch(/^update: .+--check exited with 2/);
    expect(repository.listCalls('claude')).toEqual([]);
    expect(repository.listCalls('notify')).toHaveLength(1);
  });

  it('refuses a second process and names the pid of the first', async () => {
    const repository = createRepository({ claudeSource: HANGING_CLAUDE });
    const first = await startHangingLoop(repository);
    const { exitCode, output } = await repository.startLoop('--once').finished;

    first.child.kill('SIGTERM');
    await first.finished;

    expect(exitCode).toBe(EXIT_CODE.REFUSED);
    expect(output.error.code).toBe('already-running');
    expect(output.error.message).toContain(`${LOOP_AGENT} already runs as pid ${first.child.pid},`);
    expect(repository.listCalls('claude')).toHaveLength(1);
  });

  it('ends the tick on a signal, logs its cost and frees the lock', async () => {
    const repository = createRepository({ claudeSource: HANGING_CLAUDE });
    const first = await startHangingLoop(repository);

    first.child.kill('SIGTERM');

    const { exitCode, output } = await first.finished;

    expect(exitCode).toBe(SIGTERM_EXIT_CODE);
    expect(output).toMatchObject({ reason: STOP_REASON.SIGNAL, tickCount: 1 });
    expect(repository.readLog()).toMatchObject([{ costUsd: 3, costUnknown: true }]);
    expect(existsSync(repository.lockPath)).toBe(false);
  });

  it('ends at once on a signal while it waits, and frees the lock', async () => {
    const repository = createRepository();
    const { child, finished } = repository.startLoop();

    await vi.waitFor(() => expect(repository.readLog()).toHaveLength(1), WAIT_OPTIONS);
    child.kill('SIGTERM');

    const { exitCode } = await finished;

    expect(exitCode).toBe(SIGTERM_EXIT_CODE);
    expect(existsSync(repository.lockPath)).toBe(false);
  });

  it('takes over the lock of a dead process', async () => {
    const repository = createRepository();
    const { pid } = spawnSync(process.execPath, ['-e', '']);

    writeLockOfPid({ lockPath: repository.lockPath, pid });

    const { output } = await repository.startLoop('--once').finished;

    expect(output).toMatchObject({ reason: STOP_REASON.ONCE, tickCount: 1 });
  });
});

const listen = ({ hasChildren }) => {
  const target = Object.assign(new EventEmitter(), { exit: vi.fn() });
  const getStopSignal = listenForStopSignal({ target, stopChildren: () => hasChildren });

  return { target, getStopSignal };
};

describe('listenForStopSignal', () => {
  it('lets a running tick end first, and a second signal ends the process at once', () => {
    const { target, getStopSignal } = listen({ hasChildren: true });

    expect(getStopSignal()).toBeNull();
    target.emit('SIGTERM');
    expect(getStopSignal()).toBe('SIGTERM');
    expect(target.exit).not.toHaveBeenCalled();

    target.emit('SIGTERM');
    expect(target.exit).toHaveBeenCalledWith(SIGTERM_EXIT_CODE);
  });

  it('ends a process that only waits at once', () => {
    const { target } = listen({ hasChildren: false });

    target.emit('SIGTERM');
    expect(target.exit).toHaveBeenCalledWith(SIGTERM_EXIT_CODE);
  });
});
