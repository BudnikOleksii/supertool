import { describe, expect, it } from 'vitest';

import { findRefusal, PUSH_ATTEMPT_COUNT, runPush } from './push.mjs';

const HEAD_SHA = 'c'.repeat(40);
const OLD_SHA = 'd'.repeat(40);
const BRANCH = 'TOOLS-X/branch';
const STAMP_PATH = '/repo/.git/supertool-push-verified.json';
const DECISION = { jobs: {} };
const MINUTE_MS = 60_000;
const STALE_MINUTES = 31;

const prepareStamp = ({ sha = HEAD_SHA, branch = BRANCH, ageMinutes = 0 } = {}) => ({
  sha,
  branch,
  verifiedAt: new Date(Date.now() - ageMinutes * MINUTE_MS).toISOString(),
});

const prepareRun = ({
  branch = BRANCH,
  status = '',
  stamp,
  checkExitCode = 0,
  pushExitCodeList = [0],
  remoteShaList = [HEAD_SHA],
} = {}) => {
  const callList = [];
  const git = {
    getCurrentBranch: () => branch,
    getStatus: () => status,
    getHeadSha: () => HEAD_SHA,
    getRemoteSha: () => remoteShaList.shift() ?? '',
    push: (target) => {
      callList.push(`push ${target}`);

      return pushExitCodeList.shift() ?? 0;
    },
  };
  const checks = {
    decide: ({ pushedRefList, remote }) => {
      callList.push(`decide ${pushedRefList.map(({ localSha }) => localSha).join(',')} ${remote}`);

      return DECISION;
    },
    runChecks: async ({ decision }) => {
      callList.push(decision === DECISION ? 'checks' : 'checks on another decision');

      return checkExitCode;
    },
    readStamp: () => stamp,
    writeStamp: ({ stampPath, sha, branch: stampedBranch }) =>
      callList.push(`stamp ${stampPath} ${sha} ${stampedBranch}`),
  };

  return {
    callList,
    run: (argumentList = []) =>
      runPush({ argumentList, git, stampPath: STAMP_PATH, checks, write: () => {} }),
  };
};

describe('findRefusal', () => {
  it('lets a clean feature branch through', () => {
    expect(findRefusal({ argumentList: [], branch: BRANCH, status: '' })).toBeUndefined();
  });

  it('refuses arguments, a detached HEAD, main and a dirty tree', () => {
    expect(findRefusal({ argumentList: ['--force'], branch: BRANCH, status: '' })).toMatch(
      /no arguments/u,
    );
    expect(findRefusal({ argumentList: [], branch: '', status: '' })).toMatch(/detached/u);
    expect(findRefusal({ argumentList: [], branch: 'main', status: '' })).toMatch(/main/u);
    expect(findRefusal({ argumentList: [], branch: BRANCH, status: '?? scratch.txt' })).toMatch(
      /uncommitted or untracked/u,
    );
  });
});

describe('runPush', () => {
  it('runs the checks on HEAD, stamps it and then pushes', async () => {
    const { callList, run } = prepareRun();

    expect(await run()).toBe(0);
    expect(callList).toEqual([
      `decide ${HEAD_SHA} origin`,
      'checks',
      `stamp ${STAMP_PATH} ${HEAD_SHA} ${BRANCH}`,
      `push ${BRANCH}`,
    ]);
  });

  it('neither stamps nor pushes when the checks fail', async () => {
    const { callList, run } = prepareRun({ checkExitCode: 1 });

    expect(await run()).toBe(1);
    expect(callList).toEqual([`decide ${HEAD_SHA} origin`, 'checks']);
  });

  it('runs nothing and pushes nothing when it refuses', async () => {
    const { callList, run } = prepareRun({ status: ' M apps/api/src/main.ts' });

    expect(await run()).toBe(1);
    expect(callList).toEqual([]);
  });

  it('skips the checks for a HEAD with a fresh stamp of this branch', async () => {
    const { callList, run } = prepareRun({ stamp: prepareStamp() });

    expect(await run()).toBe(0);
    expect(callList).toEqual([`stamp ${STAMP_PATH} ${HEAD_SHA} ${BRANCH}`, `push ${BRANCH}`]);
  });

  it.each([
    ['an older commit', { sha: OLD_SHA }],
    ['another branch', { branch: 'TOOLS-Y/other' }],
    ['a stamp older than 30 minutes', { ageMinutes: STALE_MINUTES }],
  ])('runs the checks again for a stamp of %s', async (_name, stampOverride) => {
    const { callList, run } = prepareRun({ stamp: prepareStamp(stampOverride) });

    expect(await run()).toBe(0);
    expect(callList).toContain('checks');
  });

  it('stamps again before every push attempt, since the hook consumes the stamp', async () => {
    const { callList, run } = prepareRun({ pushExitCodeList: [1, 0] });

    await run();

    expect(callList.filter((call) => call.startsWith('stamp'))).toHaveLength(PUSH_ATTEMPT_COUNT);
  });

  it('retries a push that failed or left the remote branch behind', async () => {
    const { callList, run } = prepareRun({
      pushExitCodeList: [0, 0],
      remoteShaList: [OLD_SHA, HEAD_SHA],
    });

    expect(await run()).toBe(0);
    expect(callList.filter((call) => call.startsWith('push'))).toHaveLength(2);
  });

  it(`gives up after ${PUSH_ATTEMPT_COUNT} attempts`, async () => {
    const { callList, run } = prepareRun({ pushExitCodeList: [1, 1, 1], remoteShaList: [] });

    expect(await run()).toBe(1);
    expect(callList.filter((call) => call.startsWith('push'))).toHaveLength(PUSH_ATTEMPT_COUNT);
  });
});
