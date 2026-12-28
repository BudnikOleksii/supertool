import { EMPTY_LENGTH } from '../ops/changed-areas.mjs';
import { runStep } from './child-process.mjs';

const MAX_RETRY_COUNT = 2;
const RETRY_STEP = 1;
const LOST_ENTRY_PATTERN = /\.git\/worktrees\/[^\n]+: No such file or directory/u;

export const buildAddWorktreeCommand = ({ path, ref }) => [
  'git',
  'worktree',
  'add',
  '--detach',
  path,
  ref,
];

/*
 * A `git fetch` of any process starts `git maintenance` in the background. Its `worktree prune`
 * deletes an entry in `.git/worktrees` that has no files yet, so it can take away the entry that
 * `git worktree add` has just created (#306). Git then leaves nothing behind, and a new try is safe.
 */
export const addWorktree = async (
  deps,
  { path, ref, ...options },
  retryCount = MAX_RETRY_COUNT,
) => {
  try {
    return await runStep(deps, buildAddWorktreeCommand({ path, ref }), options);
  } catch (error) {
    if (retryCount <= EMPTY_LENGTH || !LOST_ENTRY_PATTERN.test(error.message)) {
      throw error;
    }
  }

  return addWorktree(deps, { path, ref, ...options }, retryCount - RETRY_STEP);
};
