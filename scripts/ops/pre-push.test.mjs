import { describe, expect, it } from 'vitest';

import { JOB } from './changed-areas.mjs';
import {
  BUILD_ENVIRONMENT_DEFAULTS,
  FLAG,
  formatBusyPortReason,
  formatFailure,
  parseRunArgumentList,
  parseSeconds,
  prepareBuildEnvironment,
} from './e2e-run.mjs';
import { getPushDecision, parsePushedRefList } from './pre-push.mjs';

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

describe('getPushDecision', () => {
  const decide = (pathListBySha) =>
    getPushDecision({
      pushedRefList: Object.keys(pathListBySha).map((localSha) => ({ localSha })),
      remote: 'origin',
      findMergeBase: () => 'base',
      listChangedPaths: ({ head }) => pathListBySha[head],
    });

  it('skips e2e for a docs-only push', () => {
    expect(decide({ [LOCAL_SHA]: ['docs/modernization/README.md'] }).jobs[JOB.E2E].run).toBe(false);
  });

  it('skips e2e for a claim push with no commits ahead of main', () => {
    expect(decide({ [LOCAL_SHA]: [] }).jobs[JOB.E2E].run).toBe(false);
  });

  it('skips e2e when nothing is pushed', () => {
    expect(decide({}).jobs[JOB.E2E].run).toBe(false);
  });

  it('runs e2e for an app change and names the path', () => {
    const actual = decide({ [LOCAL_SHA]: ['docs/a.md', 'apps/money-tracker/src/app/page.tsx'] });

    expect(actual.jobs[JOB.E2E]).toEqual({
      run: true,
      reason: 'apps/money-tracker/src/app/page.tsx',
    });
  });

  it('runs e2e when any of several pushed refs needs it', () => {
    const actual = decide({ [LOCAL_SHA]: ['docs/a.md'], [OTHER_SHA]: ['pnpm-lock.yaml'] });

    expect(actual.jobs[JOB.E2E].run).toBe(true);
  });

  it('runs e2e when the merge base with main cannot be found', () => {
    const actual = getPushDecision({
      pushedRefList: [{ localSha: LOCAL_SHA }],
      remote: 'fork',
      findMergeBase: () => {
        throw new Error('no merge base');
      },
      listChangedPaths: () => [],
    });

    expect(actual.jobs[JOB.E2E]).toEqual({ run: true, reason: 'no merge base with fork/main' });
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
