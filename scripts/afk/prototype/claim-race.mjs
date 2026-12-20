import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { parseArgs } from 'node:util';

import {
  claimItem,
  getClaimState,
  heartbeatClaim,
  CLAIM_REASON,
  releaseClaim,
  takeoverClaim,
} from '../claim.mjs';
import { createRefusal, createUsageError, EXIT_CODE, parseItemNumber, runCli } from '../cli.mjs';
import { postComment } from '../comment.mjs';
import { loadConfig, REPO_ROOT } from '../config.mjs';
import { createGh } from '../gh.mjs';
import { checkHasLabelKey, moveLabel, NO_LABEL, TRANSITION_VIA } from '../labels.mjs';
import { checkIsTrustedLogin, listAgentCommentList } from '../markers.mjs';
import { createFakeGh } from '../testing/fake-gh.mjs';

export const SCRATCH_TITLE_TAG = '[afk-scratch]';

const RACE_ROLE = 'team-lead';
const TAKEOVER_PHASE = 'implement';
const DEFAULT_INSTANCE_COUNT = 3;
const DEFAULT_TRIAL_COUNT = 50;
const DEFAULT_TAKEOVER_COUNT = 5;
const RESULT_DIR = join(REPO_ROOT, '.afk', 'prototype');
const LIVE_RESULT_FILE_NAME = 'claim-race.md';
const FAKE_RESULT_FILE_NAME = 'claim-race-fake.md';
const MS_PER_MINUTE = 60_000;
const DEFAULT_LIVE_PAUSE_SECONDS = 5;
const MS_PER_SECOND = 1000;
const FAKE_SLEEP_DIVISOR = 100;
const FAKE_MAX_LATENCY_MS = 15;
const FAKE_MAX_CLOCK_STEP_MS = 700;
const FAKE_ISSUE_NUMBER = 1;
const LCG_MULTIPLIER = 1_664_525;
const LCG_INCREMENT = 1_013_904_223;
const LCG_MODULUS = 2 ** 32;
const ISO_DATE_LENGTH = 10;
const EMPTY_REDACTION = { envNameList: [], env: {} };

export const createRandom = (seed) => {
  let state = seed % LCG_MODULUS;

  return () => {
    state = (state * LCG_MULTIPLIER + LCG_INCREMENT) % LCG_MODULUS;

    return state / LCG_MODULUS;
  };
};

const listAgentList = (instanceCount) =>
  Array.from({ length: instanceCount }, (_unused, index) => `${RACE_ROLE}-${index + 1}`);

const cleanUpTrial = async (ctx, { number, knownCommentIdSet, agentList }) => {
  const commentList = await ctx.gh.listComments(number);
  const trialCommentList = listAgentCommentList(commentList, ctx.config.humans).filter(
    ({ comment, marker }) => !knownCommentIdSet.has(comment.id) && agentList.includes(marker.agent),
  );

  for (const { comment } of trialCommentList) {
    await ctx.gh.deleteComment(comment.id);
  }

  if (checkHasLabelKey(await ctx.gh.getIssue(number), ctx.config, 'inProgress')) {
    await moveLabel(ctx, {
      number,
      from: 'inProgress',
      to: NO_LABEL,
      via: TRANSITION_VIA.CLAIM,
    });
  }
};

const runRaceTrial = async ({ createCtx, number, agentList }) => {
  const observer = createCtx();
  const knownCommentIdSet = new Set(
    (await observer.gh.listComments(number)).map((comment) => comment.id),
  );
  const resultList = await Promise.all(
    agentList.map((agent) => claimItem(createCtx(), { number, agent })),
  );
  const state = getClaimState({
    commentList: await observer.gh.listComments(number),
    config: observer.config,
    now: observer.now(),
  });
  const winnerList = resultList.filter((result) => result.ok);
  const remainingClaimCount = state.liveList.length + state.staleList.length;
  const hasSingleWinner =
    winnerList.length === 1 &&
    remainingClaimCount === 1 &&
    state.holder?.agent === winnerList[0].agent;

  for (const winner of winnerList) {
    await releaseClaim(createCtx(), { number, agent: winner.agent, reason: 'race trial done' });
  }

  await cleanUpTrial(observer, { number, knownCommentIdSet, agentList });

  return {
    winnerCount: winnerList.length,
    hasSingleWinner,
    isDoubleClaim: winnerList.length > 1,
    orphanCommentCount: Math.max(0, remainingClaimCount - winnerList.length),
    loserReasonList: resultList.filter((result) => !result.ok).map((result) => result.reason),
  };
};

const runTakeoverTrial = async ({ createCtx, number, agentList }) => {
  const [staleAgent, takingAgent] = agentList;
  const observer = createCtx();
  const staleOffsetMs = (observer.config.claim.ttlMinutes + 1) * MS_PER_MINUTE;
  const knownCommentIdSet = new Set(
    (await observer.gh.listComments(number)).map((comment) => comment.id),
  );
  const staleCtx = createCtx();
  const backdatedCtx = {
    ...staleCtx,
    now: () => new Date(staleCtx.now().getTime() - staleOffsetMs),
  };
  const staleClaim = await claimItem(backdatedCtx, { number, agent: staleAgent });

  await postComment(staleCtx, {
    number,
    marker: { role: RACE_ROLE, agent: staleAgent, kind: 'status', phase: TAKEOVER_PHASE },
    body: `Next phase: ${TAKEOVER_PHASE}.`,
  });

  const takeover = await takeoverClaim(createCtx(), { number, agent: takingAgent });
  const staleHeartbeat = await heartbeatClaim(createCtx(), { number, agent: staleAgent });
  const branchList = takeover.branchList ?? [];
  const isContinued =
    staleClaim.ok &&
    takeover.ok &&
    takeover.previousClaim?.commentId === staleClaim.claimCommentId &&
    takeover.lastStatus?.phase === TAKEOVER_PHASE &&
    branchList.length > 0 &&
    staleHeartbeat.reason === CLAIM_REASON.SUPERSEDED;

  await cleanUpTrial(observer, { number, knownCommentIdSet, agentList });

  return {
    isContinued,
    takeoverOk: takeover.ok,
    takeoverReason: takeover.reason ?? null,
    resumedPhase: takeover.lastStatus?.phase ?? null,
    branchList,
    staleHeartbeatReason: staleHeartbeat.reason ?? null,
  };
};

const formatResultTable = (summary) =>
  [
    '| Date | Trials | Single winner | Double claims | Orphan comments | Takeovers | Result |',
    '|---|---|---|---|---|---|---|',
    `| ${summary.date} | ${summary.trialCount} | ${summary.singleWinnerCount} | ${summary.doubleClaimCount} | ${summary.orphanCommentCount} | ${summary.takeoverContinuedCount} of ${summary.takeoverCount} | ${summary.result} |`,
  ].join('\n');

export const runClaimRace = async ({
  createCtx,
  number,
  instanceCount = DEFAULT_INSTANCE_COUNT,
  trialCount = DEFAULT_TRIAL_COUNT,
  takeoverCount = DEFAULT_TAKEOVER_COUNT,
  pauseBetweenTrials = async () => {},
}) => {
  const agentList = listAgentList(instanceCount);
  const raceTrialList = [];
  const takeoverTrialList = [];

  for (let trial = 0; trial < trialCount; trial += 1) {
    raceTrialList.push(await runRaceTrial({ createCtx, number, agentList }));
    await pauseBetweenTrials();
  }

  for (let trial = 0; trial < takeoverCount; trial += 1) {
    takeoverTrialList.push(await runTakeoverTrial({ createCtx, number, agentList }));
    await pauseBetweenTrials();
  }

  const singleWinnerCount = raceTrialList.filter((trial) => trial.hasSingleWinner).length;
  const doubleClaimCount = raceTrialList.filter((trial) => trial.isDoubleClaim).length;
  const orphanCommentCount = raceTrialList.reduce(
    (total, trial) => total + trial.orphanCommentCount,
    0,
  );
  const takeoverContinuedCount = takeoverTrialList.filter((trial) => trial.isContinued).length;
  const hasPassed =
    singleWinnerCount === trialCount &&
    doubleClaimCount === 0 &&
    orphanCommentCount === 0 &&
    takeoverContinuedCount === takeoverCount;
  const summary = {
    date: createCtx().now().toISOString().slice(0, ISO_DATE_LENGTH),
    instanceCount,
    trialCount,
    singleWinnerCount,
    doubleClaimCount,
    orphanCommentCount,
    takeoverCount,
    takeoverContinuedCount,
    result: hasPassed ? 'pass' : 'fail',
  };

  return {
    ok: hasPassed,
    ...summary,
    table: formatResultTable(summary),
    raceTrialList,
    takeoverTrialList,
  };
};

export const createRaceConfig = (config, instanceCount) => ({
  ...config,
  roles: {
    ...config.roles,
    [RACE_ROLE]: { ...config.roles[RACE_ROLE], instances: Math.max(instanceCount, 2) },
  },
});

export const createFakeRaceSetup = ({
  config,
  seed,
  readLagMs = 0,
  sleepDivisor = FAKE_SLEEP_DIVISOR,
  maxLatencyMs = FAKE_MAX_LATENCY_MS,
}) => {
  const random = createRandom(seed);
  let clockMs = Date.parse('2026-12-20T10:00:00.000Z');
  const now = () => {
    clockMs += Math.floor(random() * FAKE_MAX_CLOCK_STEP_MS);

    return new Date(clockMs);
  };
  const fakeGh = createFakeGh({
    now,
    login: config.humans[0],
    readLagMs,
    latency: () => wait(Math.floor(random() * maxLatencyMs)),
  });
  const number = fakeGh.seedIssue({
    number: FAKE_ISSUE_NUMBER,
    title: `${SCRATCH_TITLE_TAG} claim race`,
  });

  fakeGh.store.branchList.push(`TOOLS-${number}/claim-race`);

  return {
    number,
    fakeGh,
    createCtx: () => ({
      gh: fakeGh.as(config.humans[0]),
      config,
      now,
      sleep: (milliseconds) => wait(milliseconds / sleepDivisor),
      redaction: EMPTY_REDACTION,
    }),
  };
};

const createLiveSetup = async ({ config, number }) => {
  const createCtx = () => ({
    gh: createGh(),
    config,
    now: () => new Date(),
    sleep: (milliseconds) => wait(milliseconds),
    redaction: EMPTY_REDACTION,
  });
  const issue = await createCtx().gh.getIssue(number);
  const isScratchIssue =
    issue.state === 'open' &&
    issue.title.includes(SCRATCH_TITLE_TAG) &&
    checkIsTrustedLogin(issue.user?.login, config.humans);

  if (!isScratchIssue) {
    throw createRefusal(
      'not-a-scratch-issue',
      `#${number} must be open, opened by a login in humans, and carry "${SCRATCH_TITLE_TAG}" in its title`,
    );
  }

  return { number, createCtx };
};

const USAGE =
  'usage: claim-race.mjs (--fake [--seed <n>] | --issue <n> --confirm-live) [--instances 3] [--trials 50] [--takeovers 5] [--pause-seconds 5] [--out <path>]';

export const main = async (argList) => {
  const { values } = parseArgs({
    args: argList,
    options: {
      issue: { type: 'string' },
      instances: { type: 'string', default: String(DEFAULT_INSTANCE_COUNT) },
      trials: { type: 'string', default: String(DEFAULT_TRIAL_COUNT) },
      takeovers: { type: 'string', default: String(DEFAULT_TAKEOVER_COUNT) },
      seed: { type: 'string', default: '1' },
      'pause-seconds': { type: 'string', default: String(DEFAULT_LIVE_PAUSE_SECONDS) },
      out: { type: 'string' },
      fake: { type: 'boolean', default: false },
      'confirm-live': { type: 'boolean', default: false },
    },
  });
  const isLive = !values.fake;

  if (isLive && (values.issue === undefined || !values['confirm-live'])) {
    throw createUsageError(
      `${USAGE}; a live run posts and deletes comments on the issue, so it needs --confirm-live`,
    );
  }

  const instanceCount = parseItemNumber(values.instances, 'instances');
  const config = createRaceConfig(loadConfig(), instanceCount);
  const setup = isLive
    ? await createLiveSetup({ config, number: parseItemNumber(values.issue, 'issue') })
    : createFakeRaceSetup({ config, seed: parseItemNumber(values.seed, 'seed') });
  const result = await runClaimRace({
    createCtx: setup.createCtx,
    number: setup.number,
    instanceCount,
    trialCount: Number(values.trials),
    takeoverCount: Number(values.takeovers),
    pauseBetweenTrials: isLive
      ? () => wait(Number(values['pause-seconds']) * MS_PER_SECOND)
      : undefined,
  });

  const resultPath =
    values.out ?? join(RESULT_DIR, isLive ? LIVE_RESULT_FILE_NAME : FAKE_RESULT_FILE_NAME);

  mkdirSync(dirname(resultPath), { recursive: true });
  writeFileSync(resultPath, `${result.table}\n`);

  return {
    output: { mode: isLive ? 'live' : 'fake', resultPath, ...result },
    exitCode: result.ok ? EXIT_CODE.OK : EXIT_CODE.REFUSED,
  };
};

if (import.meta.main) {
  await runCli(main);
}
