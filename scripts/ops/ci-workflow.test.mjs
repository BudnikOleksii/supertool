import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import { describe, expect, it } from 'vitest';

import { TEST_SCOPE } from './changed-areas.mjs';

const WORKFLOW_PATH = fileURLToPath(new URL('../../.github/workflows/ci.yml', import.meta.url));
const TEST_STEP_PATTERN = /- name: Run tests\n(?<head>[\s\S]*?)run: \|\n(?<script>(?: {10}.*\n)+)/u;
const ALL_TESTS_COMMAND = 'test --filter=!@supertool/storybook';
const TOOLING_TESTS_COMMAND = 'test --filter=afk --filter=@supertool/ops-scripts';

const readTestStep = () => readFileSync(WORKFLOW_PATH, 'utf8').match(TEST_STEP_PATTERN).groups;

const runTestStep = (environment) =>
  execFileSync(
    'bash',
    ['-euo', 'pipefail', '-c', `pnpm() { echo "$*"; }\n${readTestStep().script}`],
    { encoding: 'utf8', env: environment },
  ).trim();

describe('the job test of ci.yml', () => {
  it('takes the scope from the change detection', () => {
    expect(readTestStep().head).toContain(`TEST_SCOPE: \${{ needs.init-env.outputs.test-scope }}`);
    expect(readFileSync(WORKFLOW_PATH, 'utf8')).toContain(
      `test-scope: \${{ steps.changes.outputs.test-scope }}`,
    );
  });

  it.each([
    [TEST_SCOPE.TOOLING, TOOLING_TESTS_COMMAND],
    [TEST_SCOPE.ALL, ALL_TESTS_COMMAND],
    ['', ALL_TESTS_COMMAND],
    ['something else', ALL_TESTS_COMMAND],
  ])('the scope "%s" runs: pnpm %s', (scope, expected) => {
    expect(runTestStep({ TEST_SCOPE: scope })).toBe(expected);
  });
});
