import { describe, expect, it, vi } from 'vitest';

import { addWorktree } from './add-worktree.mjs';

const LOST_ENTRY = {
  exitCode: 128,
  stdout: '',
  stderr:
    "Preparing worktree (detached HEAD dd119f8)\nfatal: could not open '.git/worktrees/tick/locked' for writing: No such file or directory",
};
const ADDED = { exitCode: 0, stdout: '', stderr: '' };
const REQUEST = { path: '/repo/tick', ref: 'origin/main', cwd: '/repo' };

const createDeps = (...resultList) => {
  const runProcess = vi.fn();

  for (const result of resultList) {
    runProcess.mockResolvedValueOnce(result);
  }

  return { runProcess };
};

describe('addWorktree (#306)', () => {
  it('tries again when a parallel prune took the new entry away', async () => {
    const deps = createDeps(LOST_ENTRY, LOST_ENTRY, ADDED);

    await addWorktree(deps, REQUEST);

    expect(deps.runProcess).toHaveBeenCalledTimes(3);
    expect(deps.runProcess).toHaveBeenLastCalledWith({
      command: 'git',
      argList: ['worktree', 'add', '--detach', '/repo/tick', 'origin/main'],
      cwd: '/repo',
    });
  });

  it('gives up after the third loss', async () => {
    const deps = createDeps(LOST_ENTRY, LOST_ENTRY, LOST_ENTRY);

    await expect(addWorktree(deps, REQUEST)).rejects.toThrow('No such file or directory');
    expect(deps.runProcess).toHaveBeenCalledTimes(3);
  });

  it('fails at once on a missing file in the path of a worktree itself', async () => {
    const deps = createDeps({
      exitCode: 128,
      stdout: '',
      stderr:
        "fatal: could not create directory of '/repo/.claude/worktrees/tick': No such file or directory",
    });

    await expect(addWorktree(deps, REQUEST)).rejects.toThrow('No such file or directory');
    expect(deps.runProcess).toHaveBeenCalledOnce();
  });

  it('fails at once on any other error', async () => {
    const deps = createDeps({
      exitCode: 128,
      stdout: '',
      stderr: "fatal: '/repo/tick' already exists",
    });

    await expect(addWorktree(deps, REQUEST)).rejects.toThrow('already exists');
    expect(deps.runProcess).toHaveBeenCalledOnce();
  });
});
