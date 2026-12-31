import { readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

import { listCiScriptNameList } from '../ops/changed-areas.mjs';
import { readCiWorkflow } from './ci-scripts.mjs';
import { CONFIG_PATH, loadConfig, REPO_ROOT, SCHEMA_PATH, validateConfig } from './config.mjs';
import { evaluateGates, GATE_STATUS, listRiskyFileList, WAITING_ON } from './gates.mjs';
import { HUMAN_ONLY_LABEL_KEY_LIST } from './labels.mjs';
import { ROLE_QUEUE_MAP } from './queue.mjs';
import { readEnvNameList } from './redact.mjs';
import {
  createTestContext,
  GATE_SCRIPT_LIST,
  OWNER_LOGIN,
  RISKY_PATH_CASE_LIST,
  withMarker,
} from './testing/fixtures.mjs';

// The only tests about the values of this repository.
// A second repository writes its own version of this file and takes every other test unchanged.

const SPEC_LABEL_NAME_MAP = {
  idea: 'idea',
  propose: 'propose',
  initialConcept: 'initial concept',
  approvedConcept: 'approved concept',
  inDiscovery: 'in discovery',
  needsInput: 'needs input',
  prd: 'PRD',
  approved: 'approved',
  story: 'story',
  ready: 'ready',
  blocked: 'blocked',
  inProgress: 'in progress',
  bug: 'bug',
  needsHuman: 'needs human',
  papercut: 'papercut',
};

// The root scripts that ci.yml runs today, and `prepare`, which `pnpm install` runs.
const CI_ROOT_SCRIPT_LIST = [
  'build',
  'build:packages',
  'check:pinned-versions',
  'fmt:check',
  'lint',
  'lint:arch',
  'lint:arch:fixtures',
  'prepare',
  'stylelint',
  'test',
  'test:e2e',
  'type-check',
];

const STORYBOOK_CONFIG_DIR = 'apps/storybook/.storybook';

const readJson = (filePath) => JSON.parse(readFileSync(filePath, 'utf8'));

describe('afk.config.json', () => {
  it('matches its schema', () => {
    expect(validateConfig(readJson(CONFIG_PATH), readJson(SCHEMA_PATH))).toEqual([]);
  });

  it('has auto-merge on and caps a story at 30 USD (T-64)', () => {
    const config = loadConfig();

    expect(config.autoMerge).toBe(true);
    expect(config.budgets).toEqual({ dailyUsd: 150, storyUsd: 30 });
  });

  it('names the branch prefix, the story tests and the env examples of this project', () => {
    expect(loadConfig().project).toEqual({
      branchPrefix: 'TOOLS-',
      storyTestPattern: 'apps/storybook/src/stories/**/*.stories.tsx',
      envExamplePaths: ['.env.example'],
    });
  });

  it('names every label of spec section 4 with a colour and a description', () => {
    const config = loadConfig();

    expect(config.labels).toEqual(SPEC_LABEL_NAME_MAP);
    expect(Object.keys(config.labelDetails).toSorted()).toEqual(
      Object.keys(SPEC_LABEL_NAME_MAP).toSorted(),
    );
  });

  it('lists the owner as the only human and the T-22 risky paths', () => {
    const config = loadConfig();

    expect(config.humans).toEqual(['BudnikOleksii']);
    expect(config.riskyPaths).toEqual(
      expect.arrayContaining(['apps/api/src/auth/**', 'packages/adapters/auth/**']),
    );
  });

  it('treats the framework and its guard rails as risky paths (T-58)', () => {
    const config = loadConfig();
    const frameworkFileList = [
      'afk.config.json',
      'scripts/afk/gates.mjs',
      'scripts/afk/prototype/claim-race.mjs',
      '.claude/skills/afk-preamble/SKILL.md',
      '.claude/settings.json',
      '.github/workflows/ci.yml',
      ...GATE_SCRIPT_LIST,
    ];
    const ordinaryFileList = [
      'apps/money-tracker/src/app/layout.tsx',
      'docs/sdd/spec.md',
      'AGENTS.md',
      'packages/lint-config/architecture-limits.json',
      'scripts/check-i18n-parity.mjs',
      'scripts/ops/docker-clean.mjs',
      'scripts/ops/pre-push.mjs',
    ];

    expect(listRiskyFileList(frameworkFileList, config.riskyPaths)).toEqual(frameworkFileList);
    expect(listRiskyFileList(ordinaryFileList, config.riskyPaths)).toEqual([]);
  });

  it('defines a role for every queue and keeps human-only labels in the label map', () => {
    const config = loadConfig();

    expect(Object.keys(config.roles)).toEqual(expect.arrayContaining(Object.keys(ROLE_QUEUE_MAP)));
    expect(Object.keys(config.labels)).toEqual(expect.arrayContaining(HUMAN_ONLY_LABEL_KEY_LIST));
  });

  it.each(RISKY_PATH_CASE_LIST)('%s → risky: %s', (fileName, expected) => {
    expect(listRiskyFileList([fileName], loadConfig().riskyPaths).length > 0).toBe(expected);
  });

  it('names the areas of the researcher', () => {
    expect(loadConfig().focusAreas).toEqual([
      'ux',
      'accessibility',
      'performance',
      'features',
      'competitors',
    ]);
  });

  it('names the models, the tick budgets and the limits of the runner', () => {
    const { roles, claim, retries, backoffMinutes, backpressure } = loadConfig();

    expect(roles).toEqual({
      researcher: { instances: 1, model: 'claude-sonnet-5-6', tickBudgetUsd: 6 },
      'concept-reviewer': { instances: 1, model: 'claude-opus-5-6', tickBudgetUsd: 4 },
      'product-manager': { instances: 1, model: 'claude-opus-5-6', tickBudgetUsd: 8 },
      'prd-reviewer': {
        instances: 1,
        model: 'claude-opus-5-6',
        tickBudgetUsd: 5,
        idleMinutes: 3,
      },
      'team-lead': {
        instances: 1,
        model: 'claude-sonnet-5-6',
        phaseModels: {
          spec: 'claude-opus-5-6',
          'spec-review': 'claude-opus-5-6',
          implement: 'claude-opus-5-6',
          review: 'claude-opus-5-6',
          fix: 'claude-opus-5-6',
        },
        tickBudgetUsd: 15,
      },
      'code-reviewer': {
        instances: 1,
        model: 'claude-opus-5-6',
        tickBudgetUsd: 5,
        idleMinutes: 3,
      },
      'bug-hunter': { instances: 1, model: 'claude-sonnet-5-6', tickBudgetUsd: 5 },
    });
    expect(claim).toEqual({ ttlMinutes: 90, heartbeatMinutes: 30, rereadSeconds: 5 });
    expect(retries).toEqual({ specReviewRounds: 2, implementAttempts: 2, fixRounds: 3 });
    expect(backoffMinutes).toEqual([5, 10, 20, 30]);
    expect(backpressure).toEqual({ ideas: 5, bugs: 10 });
  });
});

describe('the gates of a pull request that changes the generated API client (T-140)', () => {
  const HEAD_SHA = 'e'.repeat(40);
  const GENERATED_FILE_LIST = [
    'packages/shared/core/src/api-contract/types.gen.ts',
    'packages/adapters/backend-api/src/generated/sdk.gen.ts',
    'packages/adapters/backend-api/src/generated/client/client.gen.ts',
  ];
  const MIGRATION_FILE = 'apps/api/src/database/migrations/0007_add.sql';
  const AUTH_FILE = 'apps/api/src/auth/auth.module.ts';

  const evaluateReviewedPull = async (fileNameList) => {
    const ctx = createTestContext({ config: { ...loadConfig(), humans: [OWNER_LOGIN] } });
    const number = ctx.gh.seedPull({
      headSha: HEAD_SHA,
      headPushedAt: ctx.clock.isoAfterMinutes(0),
      fileNameList,
    });

    ctx.gh.store.requiredCheckList = ['ci-ok'];
    ctx.gh.store.checkRunMap.set(HEAD_SHA, [
      { name: 'ci-ok', status: 'completed', conclusion: 'success' },
    ]);
    ctx.clock.advanceMinutes(10);
    ctx.gh.seedComment({
      number,
      body: withMarker({
        role: 'code-reviewer',
        agent: 'code-reviewer-1',
        kind: 'review',
        sha: HEAD_SHA,
        verdict: 'pass',
        mustfix: 0,
      }),
    });

    return evaluateGates(ctx, { number });
  };

  it('needs no approval when an ordinary change comes with generated files', async () => {
    const result = await evaluateReviewedPull([
      'apps/api/src/modules/users/dtos/user-response.dto.ts',
      ...GENERATED_FILE_LIST,
    ]);

    expect(result).toMatchObject({ risky: false, riskyFileList: [], result: GATE_STATUS.PASS });
  });

  it('needs no approval when a migration comes with generated files (T-167)', async () => {
    const result = await evaluateReviewedPull([...GENERATED_FILE_LIST, MIGRATION_FILE]);

    expect(result).toMatchObject({ risky: false, riskyFileList: [], result: GATE_STATUS.PASS });
  });

  it('waits for approved when another risky path changes too', async () => {
    const result = await evaluateReviewedPull([...GENERATED_FILE_LIST, AUTH_FILE]);

    expect(result).toMatchObject({
      risky: true,
      riskyFileList: [AUTH_FILE],
      result: GATE_STATUS.PENDING,
      waitingOnList: [WAITING_ON.HUMAN],
    });
  });
});

describe('.storybook/main.ts', () => {
  it('knows the stories by the glob that Storybook runs', () => {
    const { storyTestPattern } = loadConfig().project;
    const storybookConfig = readFileSync(join(REPO_ROOT, STORYBOOK_CONFIG_DIR, 'main.ts'), 'utf8');

    expect(storybookConfig).toContain(
      `stories: ['${relative(STORYBOOK_CONFIG_DIR, storyTestPattern)}'],`,
    );
  });
});

describe('ci.yml', () => {
  it('finds every root script that ci.yml runs', () => {
    const { scripts } = readJson(join(REPO_ROOT, 'package.json'));
    const nameList = listCiScriptNameList(readCiWorkflow());

    expect(
      Object.keys(scripts)
        .filter((name) => nameList.includes(name))
        .toSorted(),
    ).toEqual(CI_ROOT_SCRIPT_LIST);
  });

  it('sees every pnpm command of ci.yml, except those of one package', () => {
    const commandList = [
      ...readCiWorkflow().matchAll(/^\s*(?:- )?(?:run: )?pnpm (?<rest>.+)$/gmu),
    ].map(({ groups }) => groups.rest);
    const unseenList = commandList.filter(
      (rest) => !rest.startsWith('--filter ') && !/^(?:run )?[a-z]/u.test(rest),
    );

    expect(commandList.length).toBeGreaterThan(CI_ROOT_SCRIPT_LIST.length - 1);
    expect(unseenList).toEqual([]);
  });
});

describe('.env.example', () => {
  it('reads the names of the files that the config names', () => {
    expect(readEnvNameList(loadConfig())).toEqual(
      expect.arrayContaining(['POSTGRES_PASSWORD', 'BETTER_AUTH_SECRET']),
    );
  });
});
