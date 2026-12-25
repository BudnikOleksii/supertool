import { describe, expect, it } from 'vitest';

import { getJobDecision, JOB } from './changed-areas.mjs';
import {
  BUILD_ENVIRONMENT_DEFAULTS,
  FLAG,
  formatBusyPortReason,
  formatFailure,
  parseRunArgumentList,
  parseSeconds,
  prepareBuildEnvironment,
} from './e2e-run.mjs';
import {
  CONTOUR_SCRIPT_LIST,
  getPushDecision,
  main,
  parsePushedRefList,
  runArchitectureContour,
  runPushChecks,
} from './pre-push.mjs';

const LOCAL_SHA = 'a'.repeat(40);
const OTHER_SHA = 'b'.repeat(40);
const ZERO_SHA = '0'.repeat(40);
const BRANCH_REF = 'refs/heads/TOOLS-X/branch';
const FALLBACK_MS = 1_800_000;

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

describe('getPushDecision', () => {
  it('skips e2e for a docs-only push', () => {
    expect(
      decideByShaMap({ [LOCAL_SHA]: ['docs/modernization/README.md'] }).jobs[JOB.E2E].run,
    ).toBe(false);
  });

  it('skips e2e for a claim push with no commits ahead of main', () => {
    expect(decideByShaMap({ [LOCAL_SHA]: [] }).jobs[JOB.E2E].run).toBe(false);
  });

  it('skips e2e when nothing is pushed', () => {
    expect(decideByShaMap({}).jobs[JOB.E2E].run).toBe(false);
  });

  it('runs e2e for an app change and names the path', () => {
    const actual = decideByShaMap({
      [LOCAL_SHA]: ['docs/a.md', 'apps/money-tracker/src/app/page.tsx'],
    });

    expect(actual.jobs[JOB.E2E]).toEqual({
      run: true,
      reason: 'apps/money-tracker/src/app/page.tsx',
    });
  });

  it('runs e2e when any of several pushed refs needs it', () => {
    const actual = decideByShaMap({ [LOCAL_SHA]: ['docs/a.md'], [OTHER_SHA]: ['pnpm-lock.yaml'] });

    expect(actual.jobs[JOB.E2E].run).toBe(true);
  });

  it('runs e2e when the merge base with main cannot be found', () => {
    const actual = getPushDecision({
      pushedRefList: [{ localSha: LOCAL_SHA }],
      remote: 'fork',
      findMergeBase: () => {
        throw new Error('no merge base');
      },
      decideDiff: () => getJobDecision([]),
    });

    expect(actual.jobs[JOB.E2E]).toEqual({ run: true, reason: 'no merge base with fork/main' });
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

const prepareDecision = ({ contour, e2e }) => ({
  jobs: {
    [JOB.ARCH_CONTOUR]: { run: contour, reason: 'apps/a.ts' },
    [JOB.E2E]: { run: e2e, reason: 'apps/a.ts' },
  },
});

const runChecks = async ({ contour, e2e, contourExitCode = 0, e2eExitCode = 0 }) => {
  const stepList = [];
  const exitCode = await runPushChecks({
    decision: prepareDecision({ contour, e2e }),
    runContourStep: () => {
      stepList.push('contour');

      return contourExitCode;
    },
    runE2eStep: () => {
      stepList.push('e2e');

      return Promise.resolve(e2eExitCode);
    },
    write: () => {},
  });

  return { exitCode, stepList };
};

describe('runPushChecks', () => {
  it('runs nothing for a push that needs neither', async () => {
    expect(await runChecks({ contour: false, e2e: false })).toEqual({ exitCode: 0, stepList: [] });
  });

  it('runs the contour first and then e2e', async () => {
    expect(await runChecks({ contour: true, e2e: true })).toEqual({
      exitCode: 0,
      stepList: ['contour', 'e2e'],
    });
  });

  it('runs the contour alone for a change that cannot affect the app', async () => {
    expect(await runChecks({ contour: true, e2e: false })).toEqual({
      exitCode: 0,
      stepList: ['contour'],
    });
  });

  it('rejects the push without starting e2e when the contour fails', async () => {
    expect(await runChecks({ contour: true, e2e: true, contourExitCode: 1 })).toEqual({
      exitCode: 1,
      stepList: ['contour'],
    });
  });

  it('rejects the push when e2e fails after a green contour', async () => {
    expect(await runChecks({ contour: true, e2e: true, e2eExitCode: 3 })).toEqual({
      exitCode: 3,
      stepList: ['contour', 'e2e'],
    });
  });

  it('still runs e2e when the contour is not needed', async () => {
    expect(await runChecks({ contour: false, e2e: true })).toEqual({
      exitCode: 0,
      stepList: ['e2e'],
    });
  });
});

const decideByPathList = (pathList) =>
  getPushDecision({
    pushedRefList: [{ localSha: LOCAL_SHA }],
    remote: 'origin',
    findMergeBase: () => 'base',
    decideDiff: () => getJobDecision(pathList),
  });

describe('getPushDecision for the architecture contour', () => {
  it('runs the contour for a code change and skips it for docs and claim pushes', () => {
    expect(decideByPathList(['packages/shell/src/a.ts']).jobs[JOB.ARCH_CONTOUR].run).toBe(true);
    expect(decideByPathList(['docs/modernization/README.md']).jobs[JOB.ARCH_CONTOUR].run).toBe(
      false,
    );
    expect(decideByPathList([]).jobs[JOB.ARCH_CONTOUR].run).toBe(false);
  });
});

describe('e2e run options', () => {
  it('keeps the runner flags out of the Playwright arguments', () => {
    const actual = parseRunArgumentList([
      FLAG.KEEP_STACK,
      'src/specs/auth.spec.ts',
      FLAG.BUILD,
      '--update-snapshots',
    ]);

    expect(actual).toEqual({
      keepStack: true,
      build: true,
      playwrightArgumentList: ['src/specs/auth.spec.ts', '--update-snapshots'],
    });
  });

  it('removes the stack and skips the build by default', () => {
    expect(parseRunArgumentList([])).toEqual({
      keepStack: false,
      build: false,
      playwrightArgumentList: [],
    });
  });

  it('reads a number of seconds and falls back on anything else', () => {
    expect(parseSeconds('90', FALLBACK_MS)).toBe(90_000);
    expect(parseSeconds('0', FALLBACK_MS)).toBe(0);
    expect(parseSeconds(undefined, FALLBACK_MS)).toBe(FALLBACK_MS);
    expect(parseSeconds('', FALLBACK_MS)).toBe(FALLBACK_MS);
    expect(parseSeconds('soon', FALLBACK_MS)).toBe(FALLBACK_MS);
    expect(parseSeconds('-5', FALLBACK_MS)).toBe(FALLBACK_MS);
  });

  it('fills build placeholders only for variables that are not set', () => {
    const actual = prepareBuildEnvironment({ DATABASE_URL: 'postgres://real', PATH: '/bin' });

    expect(actual.DATABASE_URL).toBe('postgres://real');
    expect(actual.BETTER_AUTH_SECRET).toBe(BUILD_ENVIRONMENT_DEFAULTS.BETTER_AUTH_SECRET);
    expect(actual.PATH).toBe('/bin');
  });

  it('treats an empty variable as not set', () => {
    const actual = prepareBuildEnvironment({ SEED_OPERATOR_PASSWORD: '' });

    expect(actual.SEED_OPERATOR_PASSWORD).toBe(BUILD_ENVIRONMENT_DEFAULTS.SEED_OPERATOR_PASSWORD);
  });

  it('gives one-line failure reasons with the command to run by hand', () => {
    expect(formatFailure(formatBusyPortReason([3000]))).toBe(
      'e2e: port 3000 is in use by another process (see: lsof -nP -iTCP:3000 -sTCP:LISTEN); stop it first. By hand: pnpm test:e2e',
    );
    expect(formatBusyPortReason([3000, 3001])).toContain('ports 3000, 3001 are in use');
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
        runChecks: async () => {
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
  it('skips the checks once for a fresh stamp of the pushed SHA and branch, then consumes it', async () => {
    const { callList, run } = prepareMain(prepareFreshStamp());

    expect(await run(PUSH_LINE)).toBe(0);
    expect(callList).toEqual(['consume']);
  });

  it.each([
    ['another SHA', { sha: OTHER_SHA }],
    ['another branch', { branch: 'TOOLS-X/other' }],
    ['a stamp older than 30 minutes', { verifiedAt: '2000-01-01T00:00:00.000Z' }],
    ['a stamp from the future', { verifiedAt: '2999-01-01T00:00:00.000Z' }],
  ])('runs the checks in full for %s', async (_name, override) => {
    const { callList, run } = prepareMain(prepareFreshStamp(override));

    expect(await run(PUSH_LINE)).toBe(0);
    expect(callList).toEqual(['decide', 'checks']);
  });

  it('runs the checks in full when the stamped SHA goes to another remote branch', async () => {
    const { callList, run } = prepareMain(prepareFreshStamp());

    await run(`${BRANCH_REF} ${LOCAL_SHA} ${OTHER_BRANCH_REF} ${ZERO_SHA}\n`);

    expect(callList).toEqual(['decide', 'checks']);
  });

  it('runs the checks in full when there is no stamp', async () => {
    const { callList, run } = prepareMain(undefined);

    await run(PUSH_LINE);

    expect(callList).toEqual(['decide', 'checks']);
  });
});
