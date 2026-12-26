import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { stdout } from 'node:process';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { FLAG, main } from './architecture-check.mjs';
import { compareLimitsWithBase, formatRaisedLimit, getRaisedLimitList } from './base-limits.mjs';

const APP = 'apps/money-tracker';
const WIDGETS = 'packages/widgets';
const CONSOLE = 'adapter-boundaries/console';
const NEW_RULE = 'state-boundaries/no-effector';
const BASE_LIMITS = { [APP]: { [CONSOLE]: 3 } };

const compare = (limits) =>
  getRaisedLimitList({
    baseLimits: BASE_LIMITS,
    limits,
    checkIsRuleInBase: (rule) => rule === CONSOLE,
  });

describe('getRaisedLimitList', () => {
  it.each([
    ['equal limits', BASE_LIMITS],
    ['a lower limit', { [APP]: { [CONSOLE]: 1 } }],
    ['a deleted limit', {}],
    ['the first limits of a new rule', { ...BASE_LIMITS, [WIDGETS]: { [NEW_RULE]: 40 } }],
  ])('accepts %s', (_name, limits) => {
    expect(compare(limits)).toEqual([]);
  });

  it('reports a higher limit', () => {
    const [raisedLimit, ...restList] = compare({ [APP]: { [CONSOLE]: 4 } });

    expect(restList).toEqual([]);
    expect(raisedLimit).toEqual({ package: APP, rule: CONSOLE, limit: 4, baseLimit: 3 });
    expect(formatRaisedLimit(raisedLimit)).toContain(`${CONSOLE} went from 3 to 4`);
  });

  it('reports a new entry of a rule that the base has, also when another package went down', () => {
    expect(compare({ [APP]: { [CONSOLE]: 2 }, [WIDGETS]: { [CONSOLE]: 1 } })).toEqual([
      { package: WIDGETS, rule: CONSOLE, limit: 1, baseLimit: 0 },
    ]);
  });
});

describe('the comparison with a base commit', () => {
  let cwd = '';

  const git = (...argumentList) => execFileSync('git', argumentList, { cwd, stdio: 'pipe' });

  const writeFileMap = (fileMap) => {
    for (const [path, text] of Object.entries(fileMap)) {
      const filePath = join(cwd, 'packages/lint-config', path);

      mkdirSync(dirname(filePath), { recursive: true });
      writeFileSync(filePath, text);
    }
  };

  const commitFileMap = (fileMap) => {
    writeFileMap(fileMap);
    git('add', '.');
    git('-c', 'user.name=t', '-c', 'user.email=t@example.test', 'commit', '-qm', 'base');
  };

  beforeEach(() => {
    cwd = mkdtempSync(join(tmpdir(), 'base-limits-'));
    git('init', '-q');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    rmSync(cwd, { recursive: true, force: true });
  });

  it('knows a rule without a limit in the base from its fixtures', () => {
    commitFileMap({
      'architecture-limits.json': '{}',
      [`fixtures/${CONSOLE}/bad/call.ts`]: 'console.log(1);',
    });

    const limits = { [APP]: { [CONSOLE]: 1, [NEW_RULE]: 5 } };

    expect(compareLimitsWithBase({ base: 'HEAD', limits, cwd })).toEqual([
      { package: APP, rule: CONSOLE, limit: 1, baseLimit: 0 },
    ]);
  });

  it.each([
    ['a commit that is not there', 'HEAD^1', { 'architecture-limits.json': '{}' }],
    ['a base without fixtures', 'HEAD', { 'architecture-limits.json': '{}' }],
    ['a base without limits', 'HEAD', { [`fixtures/${CONSOLE}/bad/call.ts`]: '1;' }],
  ])('fails on %s', (_name, base, fileMap) => {
    commitFileMap(fileMap);

    expect(() => compareLimitsWithBase({ base, limits: {}, cwd })).toThrow();
  });

  it.each([
    ['fails when a limit grew', 4, 1, 'went from 3 to 4'],
    ['passes when no limit grew', 2, 0, 'no limit is higher than in HEAD'],
  ])('as a command %s', async (_name, limit, exitCode, message) => {
    const writeOutput = vi.spyOn(stdout, 'write').mockReturnValue(true);

    commitFileMap({
      'architecture-limits.json': JSON.stringify(BASE_LIMITS),
      [`fixtures/${CONSOLE}/bad/call.ts`]: 'console.log(1);',
    });
    writeFileMap({ 'architecture-limits.json': JSON.stringify({ [APP]: { [CONSOLE]: limit } }) });

    expect(await main([FLAG.COMPARE_LIMITS, 'HEAD'], { repoRoot: cwd })).toBe(exitCode);
    expect(writeOutput.mock.calls.flat().join('')).toContain(message);
  });

  it.each([[[FLAG.COMPARE_LIMITS]], [[FLAG.COMPARE_LIMITS, FLAG.SUMMARY]]])(
    'as a command fails without a base commit: %j',
    async (argumentList) => {
      const writeOutput = vi.spyOn(stdout, 'write').mockReturnValue(true);

      expect(await main(argumentList, { repoRoot: cwd })).toBe(1);
      expect(writeOutput.mock.calls.flat().join('')).toContain('needs the base commit');
    },
  );
});
