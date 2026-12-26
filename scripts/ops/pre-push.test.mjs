import { describe, expect, it, vi } from 'vitest';

import { getJobDecision, JOB } from './changed-areas.mjs';
import { runE2eSuite } from './e2e-run.mjs';
import {
  CONTOUR_SCRIPT_LIST,
  getPushDecision,
  main,
  parsePushedRefList,
  runArchitectureContour,
  runPushChecks,
} from './pre-push.mjs';

vi.mock('./e2e-run.mjs', () => ({ FLAG: { BUILD: '--build' }, runE2eSuite: vi.fn(() => 0) }));

const LOCAL_SHA = 'a'.repeat(40);
const OTHER_SHA = 'b'.repeat(40);
const ZERO_SHA = '0'.repeat(40);
const BRANCH_REF = 'refs/heads/TOOLS-X/branch';

describe('parsePushedRefList', () => {
  it('reads the ref lines git writes to the hook', () => {
    const actual = parsePushedRefList(`${BRANCH_REF} ${LOCAL_SHA} ${BRANCH_REF} ${ZERO_SHA}\n`);

    expect(actual).toEqual([
      { localRef: BRANCH_REF, localSha: LOCAL_SHA, remoteRef: BRANCH_REF, remoteSha: ZERO_SHA },
    ]);
  });

  it('drops branch deletions and blank lines', () => {
    const actual = parsePushedRefList(`(delete) ${ZERO_SHA} ${BRANCH_REF} ${LOCAL_SHA}\n\n`);

    expect(actual).toEqual([]);
  });
});

const decideByShaMap = (pathListBySha) =>
  getPushDecision({
    pushedRefList: Object.keys(pathListBySha).map((localSha) => ({ localSha })),
    remote: 'origin',
    findMergeBase: () => 'base',
    decideDiff: ({ head }) => getJobDecision(pathListBySha[head]),
  });

const getContourDecision = (pathListBySha) => decideByShaMap(pathListBySha).jobs[JOB.ARCH_CONTOUR];

describe('getPushDecision', () => {
  it.each([
    ['a docs-only push', { [LOCAL_SHA]: ['docs/modernization/README.md'] }],
    ['a claim push with no commits ahead of main', { [LOCAL_SHA]: [] }],
    ['a push of nothing', {}],
  ])('skips the contour for %s', (_name, pathListBySha) => {
    expect(getContourDecision(pathListBySha).run).toBe(false);
  });

  it('runs the contour for a code change and names the path', () => {
    expect(getContourDecision({ [LOCAL_SHA]: ['docs/a.md', 'packages/widgets/src/a.ts'] })).toEqual(
      {
        run: true,
        reason: 'packages/widgets/src/a.ts',
      },
    );
  });

  it('runs the contour when any of several pushed refs needs it', () => {
    const actual = getContourDecision({
      [LOCAL_SHA]: ['docs/a.md'],
      [OTHER_SHA]: ['pnpm-lock.yaml'],
    });

    expect(actual.run).toBe(true);
  });

  it('runs the contour when the merge base with main cannot be found', () => {
    const actual = getPushDecision({
      pushedRefList: [{ localSha: LOCAL_SHA }],
      remote: 'fork',
      findMergeBase: () => {
        throw new Error('no merge base');
      },
      decideDiff: () => getJobDecision([]),
    });

    expect(actual.jobs[JOB.ARCH_CONTOUR]).toEqual({
      run: true,
      reason: 'no merge base with fork/main',
    });
  });
});

describe('runArchitectureContour', () => {
  it('runs the fixture harness and then the limits check', () => {
    const scriptList = [];
    const actual = runArchitectureContour((script) => {
      scriptList.push(script);

      return 0;
    });

    expect(actual).toBe(0);
    expect(scriptList).toEqual(CONTOUR_SCRIPT_LIST);
    expect(scriptList).toEqual(['scripts/check-fixtures.mjs', 'scripts/check-architecture.mjs']);
  });

  it.each(CONTOUR_SCRIPT_LIST)('fails when %s fails', (failingScript) => {
    expect(runArchitectureContour((script) => (script === failingScript ? 1 : 0))).toBe(1);
  });
});

const runChecks = ({ pathList, contourExitCode = 0 }) => {
  const runContourStep = vi.fn(() => contourExitCode);
  const exitCode = runPushChecks({
    decision: getJobDecision(pathList),
    runContourStep,
    write: () => {},
  });

  return { exitCode, contourRunCount: runContourStep.mock.calls.length };
};

describe('runPushChecks', () => {
  it('runs nothing for a docs-only push', () => {
    expect(runChecks({ pathList: ['docs/a.md'] })).toEqual({ exitCode: 0, contourRunCount: 0 });
  });

  it('runs the contour for a code change', () => {
    expect(runChecks({ pathList: ['packages/widgets/src/a.ts'] })).toEqual({
      exitCode: 0,
      contourRunCount: 1,
    });
  });

  it('rejects the push when the contour fails', () => {
    expect(runChecks({ pathList: ['packages/widgets/src/a.ts'], contourExitCode: 1 })).toEqual({
      exitCode: 1,
      contourRunCount: 1,
    });
  });

  it('leaves the e2e suite of an app change to the pull request (T-138)', async () => {
    const pathList = ['apps/money-tracker/src/app/page.tsx'];

    expect(getJobDecision(pathList).jobs[JOB.E2E].run).toBe(true);
    // The wait also catches a suite that starts after the function has returned.
    await runChecks({ pathList }).exitCode;
    expect(runE2eSuite).not.toHaveBeenCalled();
  });
});

const STAMPED_BRANCH = 'TOOLS-X/branch';
const OTHER_BRANCH_REF = 'refs/heads/TOOLS-X/other';
const PUSH_LINE = `${BRANCH_REF} ${LOCAL_SHA} ${BRANCH_REF} ${ZERO_SHA}\n`;

const prepareMain = (stamp) => {
  const callList = [];

  return {
    callList,
    run: (input) =>
      main({
        argumentList: ['origin'],
        input,
        stamps: {
          read: () => stamp,
          consume: () => callList.push('consume'),
        },
        decide: () => {
          callList.push('decide');

          return { jobs: {} };
        },
        runChecks: () => {
          callList.push('checks');

          return 0;
        },
        write: () => {},
      }),
  };
};

const prepareFreshStamp = (override = {}) => ({
  sha: LOCAL_SHA,
  branch: STAMPED_BRANCH,
  verifiedAt: new Date().toISOString(),
  ...override,
});

describe('main and the verified-SHA stamp of pnpm push', () => {
  it('skips the checks once for a fresh stamp of the pushed SHA and branch, then consumes it', () => {
    const { callList, run } = prepareMain(prepareFreshStamp());

    expect(run(PUSH_LINE)).toBe(0);
    expect(callList).toEqual(['consume']);
  });

  it.each([
    ['another SHA', { sha: OTHER_SHA }],
    ['another branch', { branch: 'TOOLS-X/other' }],
    ['a stamp older than 30 minutes', { verifiedAt: '2000-01-01T00:00:00.000Z' }],
    ['a stamp from the future', { verifiedAt: '2999-01-01T00:00:00.000Z' }],
  ])('runs the checks in full for %s', (_name, override) => {
    const { callList, run } = prepareMain(prepareFreshStamp(override));

    expect(run(PUSH_LINE)).toBe(0);
    expect(callList).toEqual(['decide', 'checks']);
  });

  it('runs the checks in full when the stamped SHA goes to another remote branch', () => {
    const { callList, run } = prepareMain(prepareFreshStamp());

    run(`${BRANCH_REF} ${LOCAL_SHA} ${OTHER_BRANCH_REF} ${ZERO_SHA}\n`);

    expect(callList).toEqual(['decide', 'checks']);
  });

  it('runs the checks in full when there is no stamp', () => {
    const { callList, run } = prepareMain(undefined);

    run(PUSH_LINE);

    expect(callList).toEqual(['decide', 'checks']);
  });
});
