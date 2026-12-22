import { describe, expect, it } from 'vitest';

import { createGit } from './git.mjs';

const SHA = 'e'.repeat(40);

const createFakeRun =
  ({ hasCommit = true, content = null } = {}) =>
  ([, option]) => {
    if (option === '-e') {
      return { exitCode: hasCommit ? 0 : 128, stdout: '' };
    }

    return content === null ? { exitCode: 128, stdout: '' } : { exitCode: 0, stdout: content };
  };

describe('createGit', () => {
  it('reads a file of a commit, and null when the commit does not have it', () => {
    expect(
      createGit({ run: createFakeRun({ content: 'text' }) }).readFile({ sha: SHA, path: 'a.ts' }),
    ).toBe('text');
    expect(createGit({ run: createFakeRun() }).readFile({ sha: SHA, path: 'a.ts' })).toBeNull();
  });

  it('fails on a commit that was not fetched instead of reporting a missing file', () => {
    expect(() =>
      createGit({ run: createFakeRun({ hasCommit: false }) }).readFile({ sha: SHA, path: 'a.ts' }),
    ).toThrow('fetch the head of the pull request first');
  });

  it('reads the real repository', () => {
    expect(createGit().readFile({ sha: 'HEAD', path: 'package.json' })).toContain('"afk:comment"');
    expect(createGit().readFile({ sha: 'HEAD', path: 'no/such/file.ts' })).toBeNull();
    expect(createGit().readFile({ sha: 'HEAD', path: 'scripts/afk' })).toBeNull();
  });
});
