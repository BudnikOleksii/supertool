import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import { describe, expect, it } from 'vitest';

import { JOB_LIST, TEST_SCOPE } from './changed-areas.mjs';

const WORKFLOW_PATH = fileURLToPath(new URL('../../.github/workflows/ci.yml', import.meta.url));
const SETUP_ACTION_PATH = fileURLToPath(
  new URL('../../.github/actions/setup-pnpm-node-deps/action.yaml', import.meta.url),
);
const TEST_STEP_PATTERN = /- name: Run tests\n(?<head>[\s\S]*?)run: \|\n(?<script>(?: {10}.*\n)+)/u;
const SHARD_LIST_PATTERN = /shard: (?<shardList>\[[\d, ]+\])/u;
const EXCLUDED_PACKAGE_PATTERN = /--filter=!(?<name>\S+)/gu;

const REST_TESTS_COMMAND = 'test --filter=!@supertool/api --filter=!@supertool/storybook';
const TOOLING_TESTS_COMMAND = 'test --filter=afk --filter=@supertool/ops-scripts';

const readWorkflow = () => readFileSync(WORKFLOW_PATH, 'utf8');

const readSetupAction = () => readFileSync(SETUP_ACTION_PATH, 'utf8');

const readTestStep = () => readWorkflow().match(TEST_STEP_PATTERN).groups;

const runTestStep = (scope) =>
  execFileSync(
    'bash',
    ['-euo', 'pipefail', '-c', `pnpm() { echo "$*"; }\n${readTestStep().script}`],
    { encoding: 'utf8', env: { SCOPE: scope }, stdio: ['ignore', 'pipe', 'ignore'] },
  ).trim();

describe('the job test of ci.yml', () => {
  it('takes the scope from the change detection', () => {
    expect(readWorkflow()).toContain(`test-scope: \${{ steps.changes.outputs.test-scope }}`);
    expect(readTestStep().head).toContain(`SCOPE: \${{ needs.init-env.outputs.test-scope }}`);
  });

  it('runs only the two script packages for the scope "tooling"', () => {
    expect(runTestStep(TEST_SCOPE.TOOLING)).toBe(TOOLING_TESTS_COMMAND);
  });

  it.each([TEST_SCOPE.ALL, '', 'something else'])(
    'runs every package without a job of its own for the scope "%s"',
    (scope) => {
      expect(runTestStep(scope)).toBe(REST_TESTS_COMMAND);
    },
  );

  it('leaves out only packages that another job tests', () => {
    const excludedList = [...REST_TESTS_COMMAND.matchAll(EXCLUDED_PACKAGE_PATTERN)].map(
      ({ groups }) => groups.name,
    );

    for (const name of excludedList) {
      expect(readWorkflow()).toMatch(new RegExp(`^ {10}pnpm .*\\btest --filter=${name}\n`, 'mu'));
    }
  });
});

// Without the output the job runs, without the entry in `needs` ci-ok calls the job missing.
describe('the jobs that the change detection decides', () => {
  it.each(JOB_LIST)('passes the decision on %s to the job and its result to ci-ok', (job) => {
    const workflow = readWorkflow();

    expect(workflow).toContain(`      ${job}: \${{ steps.changes.outputs.${job} }}\n`);
    expect(workflow).toContain(
      `  ${job}:\n    needs: [init-env]\n    if: \${{ !cancelled() && needs.init-env.outputs.${job} != 'false' }}\n`,
    );
    expect(workflow).toMatch(new RegExp(`  ci-ok:\n    needs:\n(?: {6}.*\n)*? {8}${job},\n`, 'u'));
  });
});

describe('the job e2e of ci.yml', () => {
  it('runs every shard of the suite', () => {
    const shardList = JSON.parse(readWorkflow().match(SHARD_LIST_PATTERN).groups.shardList);

    expect(shardList).toEqual([...shardList.keys()].map((index) => index + 1));
    expect(readWorkflow()).toContain(
      `pnpm test:e2e -- --shard=\${{ matrix.shard }}/\${{ strategy.job-total }}\n`,
    );
  });

  it('gives the report of every shard its own name', () => {
    expect(readWorkflow()).toContain(`name: playwright-report-\${{ matrix.shard }}\n`);
  });
});

describe('the pnpm store in the Actions cache', () => {
  it('is saved by one job, on main only', () => {
    const saveList = readWorkflow().match(/save_store: .*/gu);

    expect(saveList).toEqual([`save_store: \${{ github.ref == 'refs/heads/main' }}`]);
    expect(readSetupAction()).toMatch(/save_store:\n(?: {4}.*\n)* {4}default: 'false'\n/u);
  });

  // Without this input pnpm/setup saves the store in every job.
  it('follows the choice of the job in pnpm/setup', () => {
    expect(readSetupAction()).toMatch(
      /uses: pnpm\/setup@.*\n {6}with:\n(?: {8}.*\n)* {8}save-cache: \$\{\{ inputs\.save_store \}\}\n/u,
    );
  });
});
