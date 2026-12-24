import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { AfkError, EXIT_CODE, runMain } from './cli.mjs';
import {
  CONFIG_PATH,
  loadConfig,
  SCHEMA_PATH,
  validateAgainstSchema,
  validateConfig,
} from './config.mjs';
import { listRiskyFileList } from './gates.mjs';
import { HUMAN_ONLY_LABEL_KEY_LIST } from './labels.mjs';
import { ROLE_QUEUE_MAP } from './queue.mjs';
import { GATE_SCRIPT_LIST } from './testing/fixtures.mjs';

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

const readSchema = () => JSON.parse(readFileSync(SCHEMA_PATH, 'utf8'));
const readRawConfig = () => JSON.parse(readFileSync(CONFIG_PATH, 'utf8'));

const validateBranchPrefix = (branchPrefix) => {
  const rawConfig = readRawConfig();

  return validateConfig(
    { ...rawConfig, project: { ...rawConfig.project, branchPrefix } },
    readSchema(),
  );
};

describe('afk.config.json', () => {
  it('matches its schema', () => {
    expect(validateConfig(readRawConfig(), readSchema())).toEqual([]);
  });

  it('has auto-merge on and caps a story at 30 USD (T-64)', () => {
    const config = loadConfig();

    expect(config.autoMerge).toBe(true);
    expect(config.budgets).toEqual({ dailyUsd: 150, storyUsd: 30 });
  });

  it('names the branch prefix and the story tests of this project', () => {
    expect(loadConfig().project).toEqual({
      branchPrefix: 'TOOLS-',
      storyTestPattern: 'apps/storybook/src/stories/**/*.stories.tsx',
    });
  });

  it('requires autoMerge to be a boolean', () => {
    const { autoMerge: _autoMerge, ...withoutSwitch } = readRawConfig();

    expect(validateConfig(withoutSwitch, readSchema())).toEqual(['/autoMerge: is required']);
    expect(validateConfig({ ...readRawConfig(), autoMerge: 'yes' }, readSchema())).toEqual([
      '/autoMerge: must be of type boolean',
    ]);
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
      expect.arrayContaining([
        'apps/api/src/database/migrations/**',
        'apps/api/src/auth/**',
        'packages/adapters/auth/**',
        '**/api-contract/**',
        'packages/adapters/backend-api/src/generated/**',
        '**/openapi.json',
      ]),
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
});

describe('validateConfig', () => {
  it('reports a missing required key with its JSON pointer', () => {
    const { humans: _humans, ...config } = readRawConfig();

    expect(validateConfig(config, readSchema())).toEqual(['/humans: is required']);
  });

  it('rejects an empty humans list, an unknown key and a wrong type', () => {
    const config = { ...readRawConfig(), humans: [], surprise: true, backoffMinutes: 'soon' };

    expect(validateConfig(config, readSchema())).toEqual([
      '/humans: must have at least 1 item(s)',
      '/backoffMinutes: must be of type array',
      '/surprise: is not an allowed property',
    ]);
  });

  it('rejects a label without details and a heartbeat that is not below the TTL', () => {
    const rawConfig = readRawConfig();
    const { idea: _idea, ...labelDetails } = rawConfig.labelDetails;
    const config = {
      ...rawConfig,
      labelDetails,
      claim: { ...rawConfig.claim, heartbeatMinutes: 90 },
    };

    expect(validateConfig(config, readSchema())).toEqual([
      '/labelDetails/idea: is required for label "idea"',
      '/claim/heartbeatMinutes: must be lower than /claim/ttlMinutes',
    ]);
  });

  it('requires the project block and both of its keys', () => {
    const { project: _project, ...withoutProject } = readRawConfig();

    expect(validateConfig(withoutProject, readSchema())).toEqual(['/project: is required']);
    expect(validateConfig({ ...withoutProject, project: {} }, readSchema())).toEqual([
      '/project/branchPrefix: is required',
      '/project/storyTestPattern: is required',
    ]);
  });

  it.each(['TOOLS-', 'DOCKET-', 'A.B-', 'story/', 'v2', '(a+|b)$', '#', '@'])(
    'accepts the branch prefix "%s"',
    (branchPrefix) => {
      expect(validateBranchPrefix(branchPrefix)).toEqual([]);
    },
  );

  it.each([
    '',
    ' ',
    'MY TOOL-',
    'A\u0007-',
    'A~',
    'A^',
    'A:',
    'A?',
    'A*',
    'A[',
    'A\\',
    'A..B-',
    'A@{',
    '-A',
    '/A',
    '.A',
    'a//b',
    'a/.b',
    'a.lock/',
  ])('rejects the branch prefix "%s", which git does not take', (branchPrefix) => {
    const problemList = validateBranchPrefix(branchPrefix);

    expect(problemList.length).toBeGreaterThan(0);
    expect(problemList.every((problem) => problem.startsWith('/project/branchPrefix: '))).toBe(
      true,
    );
  });

  it('rejects a label colour that is not six lowercase hex digits', () => {
    const rawConfig = readRawConfig();
    const config = {
      ...rawConfig,
      labelDetails: { ...rawConfig.labelDetails, bug: { color: '#FFF', description: 'x' } },
    };

    expect(validateConfig(config, readSchema())).toEqual([
      '/labelDetails/bug/color: must match ^[0-9a-f]{6}$',
    ]);
  });
});

describe('validateAgainstSchema', () => {
  it('checks enum, minimum, integer and unique items', () => {
    const schema = {
      type: 'object',
      properties: {
        mode: { enum: ['a', 'b'] },
        count: { type: 'integer', minimum: 1 },
        tagList: { type: 'array', uniqueItems: true, items: { type: 'string' } },
      },
    };

    expect(
      validateAgainstSchema({ mode: 'c', count: 0.5, tagList: ['x', 'x', 1] }, schema),
    ).toEqual([
      '/mode: must be one of a, b',
      '/count: must be of type integer',
      '/tagList: items must be unique',
      '/tagList/2: must be of type string',
    ]);
  });
});

describe('loadConfig', () => {
  it.each([
    ['a missing project block', undefined, '/project: is required'],
    [
      'an empty branch prefix',
      { ...readRawConfig().project, branchPrefix: '' },
      '/project/branchPrefix: must be at least 1 characters long',
    ],
  ])('stops a script at the start on %s and names the key', async (_name, project, problem) => {
    const root = mkdtempSync(join(tmpdir(), 'afk-config-'));
    const configPath = join(root, 'afk.config.json');

    writeFileSync(configPath, JSON.stringify({ ...readRawConfig(), project }));

    const { output, exitCode } = await runMain(() => loadConfig({ configPath }), []);

    rmSync(root, { recursive: true, force: true });

    expect(exitCode).toBe(EXIT_CODE.USAGE);
    expect(output.error.code).toBe('invalid-config');
    expect(output.error.message).toContain(problem);
  });

  it('throws a usage-class error when the file is missing', () => {
    expect(() => loadConfig({ configPath: '/nonexistent/afk.config.json' })).toThrowError(AfkError);

    try {
      loadConfig({ configPath: '/nonexistent/afk.config.json' });
    } catch (error) {
      expect(error.code).toBe('invalid-config');
      expect(error.exitCode).toBe(EXIT_CODE.USAGE);
    }
  });
});
