import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { env, execPath, stdout } from 'node:process';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { EXIT_CODE } from './changed-areas.mjs';
import {
  buildGateArgumentList,
  parseGateRequest,
  parsePlaceholderEnv,
  REPO_ROOT,
  runGates,
  runProcess,
  STREAM_LIST,
} from './run-gates.mjs';

const readRepoFile = (path) => readFileSync(join(REPO_ROOT, path), 'utf8');

const prepareRunner = (failingName) =>
  vi.fn(async ({ argumentList: [name], logPath }) => {
    writeFileSync(logPath, `log of ${name}\n@supertool/api:${name}: cache bypass\n`);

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
    [['--filter=@supertool/api'], 'per-package gates'],
    [['fmt:check', '--filter=@supertool/api'], 'per-package gates'],
    [['stylelint', '--filter=@supertool/api'], 'per-package gates'],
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

    expect(output).toContain('gates: 12 of 12 green');
  });

  it('runs the other gates after a failure, shows its log and fails', async () => {
    const runCommand = prepareRunner('lint');

    expect(await runGates({ argumentList: [], runCommand, logDirectory })).toBe(EXIT_CODE.FAILURE);
    expect(runCommand).toHaveBeenCalledTimes(STREAM_LIST.flat().length);
    expect(output).toContain('log of lint');
    expect(output).not.toContain('log of test');
    expect(output).toContain('gates: failed: lint');
  });

  it('is red when turbo ran the task in no package', async () => {
    const runCommand = vi.fn(async ({ logPath }) => {
      writeFileSync(logPath, '@supertool/core:build: done\nNo tasks were executed: test: 0\n');

      return EXIT_CODE.OK;
    });
    const argumentList = ['test', '--filter=@supertool/api'];

    expect(await runGates({ argumentList, runCommand, logDirectory })).toBe(EXIT_CODE.FAILURE);
    expect(output).toContain('no package ran this task');
    expect(output).toContain('gates: failed: test');
  });

  it.each([
    ['0', 'process.exitCode = 0', EXIT_CODE.OK],
    ['another exit code', 'process.exitCode = 3', 3],
    ['a signal', "process.kill(process.pid, 'SIGKILL')", EXIT_CODE.FAILURE],
  ])('gives the result of a real command that ends with %s', async (_name, code, exitCode) => {
    const logPath = join(logDirectory, 'real.log');
    const argumentList = ['-e', `console.log('out'); ${code}`];

    expect(await runProcess({ argumentList, logPath, childEnv: env, command: execPath })).toBe(
      exitCode,
    );
    expect(readFileSync(logPath, 'utf8')).toContain('out');
  });

  it('is red when the command cannot start', async () => {
    const logPath = join(logDirectory, 'real.log');
    const command = join(logDirectory, 'missing');

    expect(await runProcess({ argumentList: [], logPath, childEnv: env, command })).toBe(
      EXIT_CODE.FAILURE,
    );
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

describe('runGates: the logs (#440)', () => {
  let logDirectory = '';

  const runWithLog = (text) =>
    runGates({
      argumentList: ['lint:arch'],
      runCommand: async ({ logPath }) => {
        writeFileSync(logPath, text);

        return EXIT_CODE.OK;
      },
      logDirectory,
    });

  beforeEach(() => {
    logDirectory = mkdtempSync(join(tmpdir(), 'gates-'));
    vi.spyOn(stdout, 'write').mockImplementation(() => true);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    rmSync(logDirectory, { recursive: true, force: true });
  });

  it('keeps the log of the run before', async () => {
    await runWithLog('first');
    await runWithLog('second');

    expect(readFileSync(join(logDirectory, 'lint-arch.log'), 'utf8')).toBe('second');
    expect(readFileSync(join(logDirectory, 'lint-arch.previous.log'), 'utf8')).toBe('first');
  });
});
