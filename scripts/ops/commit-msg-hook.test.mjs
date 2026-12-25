import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const REPO_ROOT = join(import.meta.dirname, '..', '..');
const HOOK_PATH = '.husky/commit-msg';
const HOOK_TIMEOUT_MS = 60_000;

describe('the commit-msg hook', () => {
  let messageDir = '';

  beforeEach(() => {
    messageDir = mkdtempSync(join(tmpdir(), 'commit-msg-'));
  });

  afterEach(() => {
    rmSync(messageDir, { recursive: true, force: true });
  });

  // Git passes MERGE_MSG for a clean merge and COMMIT_EDITMSG for a commit.
  // The space is there because the path of the checkout can have one.
  const runHook = (message) => {
    const messagePath = join(messageDir, 'MERGE MSG');

    writeFileSync(messagePath, message);

    return spawnSync('sh', ['-e', HOOK_PATH, messagePath], { cwd: REPO_ROOT, encoding: 'utf8' });
  };

  it(
    'judges the message of the file that git passes',
    () => {
      const rejected = runHook('not a conventional subject\n');

      expect(rejected.status).not.toBe(0);
      expect(rejected.stdout).toContain('not a conventional subject');
      expect(runHook('chore: a conventional subject\n').status).toBe(0);
    },
    HOOK_TIMEOUT_MS,
  );

  it(
    'accepts the message that git writes for a merge',
    () => {
      expect(runHook("Merge remote-tracking branch 'origin/main' into TOOLS-1/x\n").status).toBe(0);
    },
    HOOK_TIMEOUT_MS,
  );
});
