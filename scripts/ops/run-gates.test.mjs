import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { stdout } from 'node:process';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { EXIT_CODE } from './changed-areas.mjs';
import {
  buildGateArgumentList,
  parseGateRequest,
  parsePlaceholderEnv,
  REPO_ROOT,
  runGates,
  STREAM_LIST,
} from './run-gates.mjs';

const readRepoFile = (path) => readFileSync(join(REPO_ROOT, path), 'utf8');

const prepareRunner = (failingName) =>
  vi.fn(async ({ argumentList: [name], logPath }) => {
    writeFileSync(logPath, `log of ${name}\n`);

    return name === failingName ? EXIT_CODE.FAILURE : EXIT_CODE.OK;
  });

describe('parsePlaceholderEnv', () => {
  it('reads the placeholders of ci.yml, and only them', () => {
    const placeholderEnv = parsePlaceholderEnv(readRepoFile('.github/workflows/ci.yml'));

    expect(Object.keys(placeholderEnv)).toEqual([
      'DATABASE_URL',
      'BETTER_AUTH_SECRET',
      'BETTER_AUTH_URL',
      'AUTH_TRUSTED_ORIGINS',
      'SEED_OPERATOR_EMAIL',
      'SEED_OPERATOR_PASSWORD',
      'SEED_OPERATOR_NAME',
    ]);
    expect(placeholderEnv.DATABASE_URL).toBe(
      'postgres://supertool:supertool@localhost:5432/supertool',
    );
  });

  it.each([
    ['no block', 'jobs:\n  lint:\n'],
    ['a value it cannot read', 'env:\n  A: "x y"\n'],
    ['an expression', 'env:\n  A: $VALUE\n'],
  ])('fails on %s', (_name, workflow) => {
    expect(() => parsePlaceholderEnv(workflow)).toThrow('ci.yml');
  });
});

describe('the gate list', () => {
  const gateList = STREAM_LIST.flat();

  it('names root scripts only', () => {
    const { scripts } = JSON.parse(readRepoFile('package.json'));

    expect(gateList.filter(({ name }) => scripts[name] === undefined)).toEqual([]);
  });

  it('runs the turbo gates, and only those, with --force', () => {
    const { scripts } = JSON.parse(readRepoFile('package.json'));

    for (const gate of gateList) {
      const isForced = buildGateArgumentList({ gate, filterList: [] }).includes('--force');

      expect([gate.name, isForced]).toEqual([gate.name, scripts[gate.name].includes('turbo run')]);
    }
  });
});

describe('parseGateRequest', () => {
  it('takes every gate without arguments', () => {
    expect(parseGateRequest([])).toEqual({ streamList: STREAM_LIST, filterList: [] });
  });

  it('takes named gates, with a package filter for the turbo ones', () => {
    const { streamList, filterList } = parseGateRequest(['test', '--filter=@supertool/api']);

    expect(streamList).toHaveLength(1);
    expect(buildGateArgumentList({ gate: streamList[0][0], filterList })).toEqual([
      'test',
      '--force',
      '--filter=@supertool/api',
    ]);
  });

  it.each([
    [['tests'], 'unknown gate: tests'],
    [['test', '--no-verify'], 'unknown gate: --no-verify'],
    [['--filter=@supertool/api'], 'turbo gates'],
    [['fmt:check', '--filter=@supertool/api'], 'turbo gates'],
  ])('refuses %j', (argumentList, problem) => {
    expect(parseGateRequest(argumentList).problem).toContain(problem);
  });
});

describe('runGates', () => {
  let logDirectory = '';
  let output = '';

  beforeEach(() => {
    logDirectory = mkdtempSync(join(tmpdir(), 'gates-'));
    output = '';
    vi.spyOn(stdout, 'write').mockImplementation((text) => {
      output += text;

      return true;
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    rmSync(logDirectory, { recursive: true, force: true });
  });

  it('runs every gate with the placeholders over the environment', async () => {
    const runCommand = prepareRunner();
    const baseEnv = { PATH: '/bin', DATABASE_URL: 'postgres://real' };

    expect(await runGates({ argumentList: [], runCommand, logDirectory, baseEnv })).toBe(
      EXIT_CODE.OK,
    );
    expect(runCommand.mock.calls.map(([{ argumentList }]) => argumentList[0]).toSorted()).toEqual(
      STREAM_LIST.flat()
        .map(({ name }) => name)
        .toSorted(),
    );

    for (const [{ childEnv }] of runCommand.mock.calls) {
      expect(childEnv).toMatchObject({
        PATH: '/bin',
        DATABASE_URL: 'postgres://supertool:supertool@localhost:5432/supertool',
      });
    }

    expect(output).toContain('gates: 10 of 10 green');
  });

  it('runs the other gates after a failure, shows its log and fails', async () => {
    const runCommand = prepareRunner('lint');

    expect(await runGates({ argumentList: [], runCommand, logDirectory })).toBe(EXIT_CODE.FAILURE);
    expect(runCommand).toHaveBeenCalledTimes(STREAM_LIST.flat().length);
    expect(output).toContain('log of lint');
    expect(output).not.toContain('log of test');
    expect(output).toContain('gates: failed: lint');
  });

  it('starts nothing for a wrong request', async () => {
    const runCommand = prepareRunner();

    expect(await runGates({ argumentList: ['tests'], runCommand, logDirectory })).toBe(
      EXIT_CODE.FAILURE,
    );
    expect(runCommand).not.toHaveBeenCalled();
    expect(output).toContain('usage: pnpm gates');
  });
});
