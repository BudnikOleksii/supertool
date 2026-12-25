import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { AfkError, EXIT_CODE, runMain } from './cli.mjs';
import { loadConfig, SCHEMA_PATH, validateAgainstSchema, validateConfig } from './config.mjs';
import { TEST_CONFIG_PATH } from './testing/fixtures.mjs';

const readSchema = () => JSON.parse(readFileSync(SCHEMA_PATH, 'utf8'));
const readRawConfig = () => JSON.parse(readFileSync(TEST_CONFIG_PATH, 'utf8'));

const validateBranchPrefix = (branchPrefix) => {
  const rawConfig = readRawConfig();

  return validateConfig(
    { ...rawConfig, project: { ...rawConfig.project, branchPrefix } },
    readSchema(),
  );
};

describe('validateConfig', () => {
  it('accepts the config of the tests', () => {
    expect(validateConfig(readRawConfig(), readSchema())).toEqual([]);
  });

  it('requires autoMerge to be a boolean', () => {
    const { autoMerge: _autoMerge, ...withoutSwitch } = readRawConfig();

    expect(validateConfig(withoutSwitch, readSchema())).toEqual(['/autoMerge: is required']);
    expect(validateConfig({ ...readRawConfig(), autoMerge: 'yes' }, readSchema())).toEqual([
      '/autoMerge: must be of type boolean',
    ]);
  });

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

  it('rejects an idle pause under one minute', () => {
    const rawConfig = readRawConfig();
    const { 'code-reviewer': reviewer } = rawConfig.roles;
    const config = {
      ...rawConfig,
      roles: { ...rawConfig.roles, 'code-reviewer': { ...reviewer, idleMinutes: 0 } },
    };

    expect(validateConfig(config, readSchema())).toEqual([
      '/roles/code-reviewer/idleMinutes: must be at least 1',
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

  it('requires the project block and each of its keys', () => {
    const { project: _project, ...withoutProject } = readRawConfig();

    expect(validateConfig(withoutProject, readSchema())).toEqual(['/project: is required']);
    expect(validateConfig({ ...withoutProject, project: {} }, readSchema())).toEqual([
      '/project/branchPrefix: is required',
      '/project/storyTestPattern: is required',
      '/project/envExamplePaths: is required',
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

const validateEnvExamplePaths = (envExamplePaths) => {
  const rawConfig = readRawConfig();

  return validateConfig(
    { ...rawConfig, project: { ...rawConfig.project, envExamplePaths } },
    readSchema(),
  );
};

describe('validateConfig: project.envExamplePaths (T-135)', () => {
  it.each(['/etc/x', '..', '../x', 'a/../x', 'a/..', ''])(
    'rejects the env example path "%s", which leaves the repository',
    (path) => {
      expect(validateEnvExamplePaths([path])).toEqual([
        expect.stringMatching(/^\/project\/envExamplePaths\/0: must match /),
      ]);
    },
  );

  it.each([[[]], [['.env.example', 'apps/a..b/.env.example']]])(
    'takes the env example paths %j',
    (envExamplePaths) => {
      expect(validateEnvExamplePaths(envExamplePaths)).toEqual([]);
    },
  );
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
