import { existsSync } from 'node:fs';
import { join, sep } from 'node:path';

import { EXIT_CODE } from './cli.mjs';

const SCRATCH_PATH = join('.afk', 'scratch');
const WORKTREE_LINE_PREFIX = 'worktree ';

const runGit = ({ runProcess }, argList, cwd) => runProcess({ command: 'git', argList, cwd });

/*
 * The removal of a worktree takes the scratch worktrees inside it away without telling git (#440).
 * Their entries then stop a later `git worktree add` under the same name. `git worktree prune`
 * would also drop the entries of other places, so only the entries of this worktree go, by path.
 */
export const removeLostScratch = async (deps, { worktreePath, cwd }) => {
  const { stdout } = await runGit(deps, ['worktree', 'list', '--porcelain'], cwd);
  const scratchPrefix = join(worktreePath, SCRATCH_PATH) + sep;
  const lostPathList = stdout
    .split('\n')
    .filter((line) => line.startsWith(WORKTREE_LINE_PREFIX + scratchPrefix))
    .map((line) => line.slice(WORKTREE_LINE_PREFIX.length))
    .filter((path) => !existsSync(path));

  const leftPathList = [];

  for (const path of lostPathList) {
    const { exitCode } = await runGit(deps, ['worktree', 'remove', '--force', path], cwd);

    if (exitCode !== EXIT_CODE.OK) {
      leftPathList.push(path);
    }
  }

  return leftPathList;
};
