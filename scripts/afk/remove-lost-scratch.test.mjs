import { execFileSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { runChildProcess } from './child-process.mjs';
import { removeLostScratch } from './remove-lost-scratch.mjs';

const IDENTITY = ['-c', 'user.name=t', '-c', 'user.email=t@t'];

const runGitIn = (root, argList) =>
  execFileSync('git', ['-C', root, ...argList], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  });

const createRepository = () => {
  const directory = mkdtempSync(join(tmpdir(), 'lost-scratch-'));
  const root = realpathSync(directory);

  runGitIn(root, ['init', '-q']);
  writeFileSync(join(root, '.gitignore'), '.afk\n');
  runGitIn(root, ['add', '.gitignore']);
  runGitIn(root, [...IDENTITY, 'commit', '-q', '-m', 'x']);

  return root;
};

describe('removeLostScratch (#440)', () => {
  let root = '';
  let tickPath = '';

  const addWorktree = (path) => runGitIn(root, ['worktree', 'add', '-q', '--detach', path]);
  const listRegistered = () => runGitIn(root, ['worktree', 'list', '--porcelain']);
  const clean = () =>
    removeLostScratch({ runProcess: runChildProcess }, { worktreePath: tickPath, cwd: root });

  beforeEach(() => {
    root = createRepository();
    tickPath = join(root, 'tick');
    addWorktree(tickPath);
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it('removes what the removal of the outer worktree leaves registered', async () => {
    addWorktree(join(tickPath, '.afk/scratch/old'));
    addWorktree(join(tickPath, '.afk/scratch/mut'));
    runGitIn(root, ['worktree', 'remove', tickPath]);

    expect(listRegistered()).toContain('.afk/scratch/old');

    await clean();

    expect(listRegistered()).not.toContain('.afk/scratch');
  });

  it('keeps a scratch worktree with a directory, and a lost worktree of another place', async () => {
    const lostElsewhere = join(root, 'elsewhere');

    addWorktree(join(tickPath, '.afk/scratch/live'));
    addWorktree(lostElsewhere);
    rmSync(lostElsewhere, { recursive: true });

    await clean();

    expect(listRegistered()).toContain('.afk/scratch/live');
    expect(listRegistered()).toContain(lostElsewhere);
  });
});

describe('removeLostScratch when git fails (#440)', () => {
  const tickPath = '/repo/tick';
  const target = { worktreePath: tickPath, cwd: '/repo' };

  it('returns the entries that git did not remove', async () => {
    const lostPath = join(tickPath, '.afk/scratch/old');
    const runProcess = vi
      .fn()
      .mockResolvedValueOnce({ exitCode: 0, stdout: `worktree ${lostPath}\n`, stderr: '' })
      .mockResolvedValueOnce({ exitCode: 128, stdout: '', stderr: 'fatal' });

    expect(await removeLostScratch({ runProcess }, target)).toEqual([lostPath]);
  });

  it('does nothing when git cannot list the worktrees', async () => {
    const runProcess = vi.fn().mockResolvedValue({ exitCode: 128, stdout: '', stderr: 'fatal' });

    await removeLostScratch({ runProcess }, target);

    expect(runProcess).toHaveBeenCalledOnce();
  });
});
