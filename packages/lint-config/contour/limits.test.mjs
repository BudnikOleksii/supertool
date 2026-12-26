import { describe, expect, it } from 'vitest';

import {
  countViolations,
  formatLimitProblem,
  formatSummary,
  getLimitProblemList,
  getPackageOfFile,
  LIMIT_PROBLEM,
  lowerLimits,
  ROOT_PACKAGE,
} from './limits.mjs';

const APP = 'apps/money-tracker';
const WIDGETS = 'packages/widgets';
const CONSOLE = 'adapter-boundaries/console';
const EFFECTOR = 'state-boundaries/no-effector';
const PACKAGE_LIST = [APP, WIDGETS];
const RULE_ID_LIST = [CONSOLE, EFFECTOR];

const checkIsPackage = (directory) => PACKAGE_LIST.includes(directory);

const compare = ({ limits, counts }) =>
  getLimitProblemList({ limits, counts, checkIsPackage, ruleIdList: RULE_ID_LIST });

const getTypeList = (input) => compare(input).map(({ type }) => type);

describe('getPackageOfFile', () => {
  it('finds the nearest package directory above the file', () => {
    expect(getPackageOfFile({ file: `${APP}/src/app/page.tsx`, checkIsPackage })).toBe(APP);
  });

  it('counts a file outside every package against the repo root', () => {
    expect(getPackageOfFile({ file: 'commitlint.config.ts', checkIsPackage })).toBe(ROOT_PACKAGE);
    expect(getPackageOfFile({ file: 'scripts/check-fixtures.mjs', checkIsPackage })).toBe(
      ROOT_PACKAGE,
    );
  });
});

describe('countViolations', () => {
  it('counts per package and rule', () => {
    const actual = countViolations({
      violationList: [
        { file: `${APP}/src/a.ts`, ruleId: CONSOLE },
        { file: `${APP}/src/b.ts`, ruleId: CONSOLE },
        { file: `${APP}/src/b.ts`, ruleId: EFFECTOR },
        { file: `${WIDGETS}/src/c.ts`, ruleId: CONSOLE },
      ],
      checkIsPackage,
    });

    expect(actual).toEqual({ [APP]: { [CONSOLE]: 2, [EFFECTOR]: 1 }, [WIDGETS]: { [CONSOLE]: 1 } });
  });
});

describe('getLimitProblemList', () => {
  it('passes when every count equals its limit', () => {
    const state = { [APP]: { [CONSOLE]: 3 }, [ROOT_PACKAGE]: { [EFFECTOR]: 1 } };

    expect(compare({ limits: state, counts: state })).toEqual([]);
  });

  it('passes with no limits and no violations', () => {
    expect(compare({ limits: {}, counts: {} })).toEqual([]);
  });

  it('fails when a count is above its limit', () => {
    const actual = compare({
      limits: { [APP]: { [CONSOLE]: 3 } },
      counts: { [APP]: { [CONSOLE]: 4 } },
    });

    expect(actual).toEqual([
      { type: LIMIT_PROBLEM.GROWN, package: APP, rule: CONSOLE, limit: 3, count: 4 },
    ]);
  });

  it('fails when a count is below its limit, until the limit is lowered', () => {
    const limits = { [APP]: { [CONSOLE]: 3 } };

    expect(getTypeList({ limits, counts: { [APP]: { [CONSOLE]: 2 } } })).toEqual([
      LIMIT_PROBLEM.STALE,
    ]);
    expect(getTypeList({ limits, counts: {} })).toEqual([LIMIT_PROBLEM.STALE]);
  });

  it('fails for a violation that has no limit at all', () => {
    const actual = compare({
      limits: { [APP]: { [CONSOLE]: 1 } },
      counts: { [APP]: { [CONSOLE]: 1 }, [WIDGETS]: { [EFFECTOR]: 2 } },
    });

    expect(actual).toEqual([
      { type: LIMIT_PROBLEM.GROWN, package: WIDGETS, rule: EFFECTOR, limit: 0, count: 2 },
    ]);
  });

  it('notices a fix in one rule that is paid for with a violation of another', () => {
    const actual = getTypeList({
      limits: { [APP]: { [CONSOLE]: 3 } },
      counts: { [APP]: { [CONSOLE]: 2, [EFFECTOR]: 1 } },
    });

    expect(actual).toEqual([LIMIT_PROBLEM.STALE, LIMIT_PROBLEM.GROWN]);
  });

  it('fails for a limit of an unknown package', () => {
    expect(getTypeList({ limits: { 'apps/gone': { [CONSOLE]: 1 } }, counts: {} })).toEqual([
      LIMIT_PROBLEM.UNKNOWN_PACKAGE,
    ]);
  });

  it('fails for a limit of an unknown rule', () => {
    expect(getTypeList({ limits: { [APP]: { 'contour/gone': 1 } }, counts: {} })).toEqual([
      LIMIT_PROBLEM.UNKNOWN_RULE,
    ]);
  });

  it.each([0, -1, 1.5, '2', null])('fails for the malformed limit %j', (limit) => {
    expect(getTypeList({ limits: { [APP]: { [CONSOLE]: limit } }, counts: {} })).toEqual([
      LIMIT_PROBLEM.INVALID,
    ]);
  });

  it.each([[[]], [null], [3]])('fails for the malformed limits file %j', (limits) => {
    expect(getTypeList({ limits, counts: {} })).toEqual([LIMIT_PROBLEM.INVALID]);
  });

  it('fails for a package entry that is not an object, and still sees its violations', () => {
    const actual = getTypeList({ limits: { [APP]: 3 }, counts: { [APP]: { [CONSOLE]: 3 } } });

    expect(actual).toEqual([LIMIT_PROBLEM.INVALID, LIMIT_PROBLEM.GROWN]);
  });

  it('formats every kind of problem', () => {
    const problemList = compare({
      limits: {
        [APP]: { [CONSOLE]: 3, [EFFECTOR]: 0, 'contour/gone': 1 },
        [WIDGETS]: { [CONSOLE]: 1 },
        'apps/gone': {},
      },
      counts: { [APP]: { [CONSOLE]: 4 } },
    });

    expect(new Set(problemList.map(({ type }) => type))).toEqual(
      new Set(Object.values(LIMIT_PROBLEM)),
    );
    problemList.map(formatLimitProblem).forEach((line) => {
      expect(line).not.toContain('undefined');
    });
  });
});

describe('lowerLimits', () => {
  it('lowers a limit to a smaller count and drops what reached zero', () => {
    const actual = lowerLimits({
      limits: { [APP]: { [CONSOLE]: 3, [EFFECTOR]: 2 }, [WIDGETS]: { [CONSOLE]: 1 } },
      counts: { [APP]: { [CONSOLE]: 1 } },
    });

    expect(actual).toEqual({ [APP]: { [CONSOLE]: 1 } });
  });

  it('never raises a limit and never adds one', () => {
    const limits = { [APP]: { [CONSOLE]: 3 } };
    const actual = lowerLimits({
      limits,
      counts: { [APP]: { [CONSOLE]: 9, [EFFECTOR]: 4 }, [WIDGETS]: { [CONSOLE]: 2 } },
    });

    expect(actual).toEqual(limits);
  });

  it('leaves the comparison green after lowering when nothing grew', () => {
    const counts = { [APP]: { [CONSOLE]: 1 } };
    const lowered = lowerLimits({ limits: { [APP]: { [CONSOLE]: 3, [EFFECTOR]: 2 } }, counts });

    expect(compare({ limits: lowered, counts })).toEqual([]);
  });
});

describe('formatSummary', () => {
  it('says so when nothing is counted', () => {
    expect(formatSummary({ limits: {}, counts: {} })).toContain('no violations');
  });

  it('prints one row per package and rule with count, limit and the total', () => {
    const actual = formatSummary({
      limits: { [APP]: { [CONSOLE]: 3 } },
      counts: { [APP]: { [CONSOLE]: 3 }, [WIDGETS]: { [EFFECTOR]: 2 } },
    });

    expect(actual).toContain(`    3 / 3     ${APP}  ${CONSOLE}`);
    expect(actual).toContain(`    2 / 0     ${WIDGETS}  ${EFFECTOR}`);
    expect(actual).toContain('total: 5');
  });
});
