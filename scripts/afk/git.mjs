import { spawnSync } from 'node:child_process';

import { AfkError, EXIT_CODE } from './cli.mjs';
import { REPO_ROOT } from './config.mjs';

const MAX_FILE_BYTES = 67_108_864;

const runGitProcess = (argList) => {
  const { status, stdout, error } = spawnSync('git', argList, {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    maxBuffer: MAX_FILE_BYTES,
    stdio: ['ignore', 'pipe', 'ignore'],
  });

  if (error !== undefined) {
    throw new AfkError({ code: 'git-failed', message: `git could not run: ${error.message}` });
  }

  return { exitCode: status, stdout };
};

export const createGit = ({ run = runGitProcess } = {}) => ({
  /*
   * `null` when the commit has no such file. A commit that was never fetched is an error, so that
   * a missing fetch is not reported as missing evidence.
   */
  readFile: ({ sha, path }) => {
    if (run(['cat-file', '-e', `${sha}^{commit}`]).exitCode !== EXIT_CODE.OK) {
      throw new AfkError({
        code: 'commit-not-fetched',
        message: `commit ${sha} is not in this repository; fetch the head of the pull request first`,
      });
    }

    // `cat-file blob`, not `show`: `show` also succeeds on a directory and prints its listing.
    const { exitCode, stdout } = run(['cat-file', 'blob', `${sha}:${path}`]);

    return exitCode === EXIT_CODE.OK ? stdout : null;
  },
});
