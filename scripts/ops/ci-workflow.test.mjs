import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import { describe, expect, it } from 'vitest';

import { TEST_SCOPE } from './changed-areas.mjs';

const WORKFLOW_PATH = fileURLToPath(new URL('../../.github/workflows/ci.yml', import.meta.url));
const SETUP_ACTION_PATH = fileURLToPath(
  new URL('../../.github/actions/setup-pnpm-node-deps/action.yaml', import.meta.url),
);
const TEST_STEP_PATTERN = /- name: Run tests\n(?<head>[\s\S]*?)run: \|\n(?<script>(?: {10}.*\n)+)/u;
const PART_LIST_PATTERN =
  /part: \$\{\{ fromJSON\(needs\.init-env\.outputs\.test-scope == '(?<scope>[^']+)' && '(?<scopePartList>[^']+)' \|\| '(?<partList>[^']+)'\) \}\}/u;
const SHARD_LIST_PATTERN = /shard: (?<shardList>\[[\d, ]+\])/u;
const EXCLUDED_PACKAGE_PATTERN = /--filter=!(?<name>\S+)/gu;

const API_TESTS_COMMAND = 'test --filter=@supertool/api';
const REST_TESTS_COMMAND = 'test --filter=!@supertool/api --filter=!@supertool/storybook';
const TOOLING_TESTS_COMMAND = 'test --filter=afk --filter=@supertool/ops-scripts';

const readWorkflow = () => readFileSync(WORKFLOW_PATH, 'utf8');

const readSetupAction = () => readFileSync(SETUP_ACTION_PATH, 'utf8');

const readTestStep = () => readWorkflow().match(TEST_STEP_PATTERN).groups;

const readPartList = () => {
  const { scope, scopePartList, partList } = readWorkflow().match(PART_LIST_PATTERN).groups;

  return { scope, scopePartList: JSON.parse(scopePartList), partList: JSON.parse(partList) };
};

const runTestStep = (part) =>
  execFileSync(
    'bash',
    ['-euo', 'pipefail', '-c', `pnpm() { echo "$*"; }\n${readTestStep().script}`],
    { encoding: 'utf8', env: { PART: part }, stdio: ['ignore', 'pipe', 'ignore'] },
  ).trim();

describe('the job test of ci.yml', () => {
  it('takes the scope from the change detection and the part from the matrix', () => {
    expect(readWorkflow()).toContain(`test-scope: \${{ steps.changes.outputs.test-scope }}`);
    expect(readTestStep().head).toContain(`PART: \${{ matrix.part }}`);
  });

  it('runs only the two script packages for the scope "tooling"', () => {
    const { scope, scopePartList } = readPartList();

    expect(scope).toBe(TEST_SCOPE.TOOLING);
    expect(scopePartList.map(runTestStep)).toEqual([TOOLING_TESTS_COMMAND]);
  });

  it('runs the API and every other package for any other scope', () => {
    expect(readPartList().partList.map(runTestStep)).toEqual([
      API_TESTS_COMMAND,
      REST_TESTS_COMMAND,
    ]);
  });

  it('leaves out only packages that another part or job tests', () => {
    const excludedList = [...REST_TESTS_COMMAND.matchAll(EXCLUDED_PACKAGE_PATTERN)].map(
      ({ groups }) => groups.name,
    );

    for (const name of excludedList) {
      expect(readWorkflow()).toMatch(new RegExp(`test --filter=${name}(?: ;;)?\n`, 'u'));
    }
  });

  it('fails for a part it does not know', () => {
    expect(() => runTestStep('something else')).toThrow('Command failed');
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
