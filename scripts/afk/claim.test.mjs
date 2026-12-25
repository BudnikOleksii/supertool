import { describe, expect, it } from 'vitest';

import {
  CLAIM_REASON,
  claimItem,
  getClaimState,
  heartbeatClaim,
  main,
  parseUiFlag,
  reapClaims,
  releaseClaim,
  takeoverClaim,
} from './claim.mjs';
import { EXIT_CODE, runMain } from './cli.mjs';
import { parseMarker } from './markers.mjs';
import { createRaceConfig } from './prototype/claim-race.mjs';
import {
  createTestConfig,
  createTestContext,
  OUTSIDER_LOGIN,
  OTHER_PROJECT,
  START_TIME,
  withMarker,
} from './testing/fixtures.mjs';

const AGENT_ONE = 'team-lead-1';
const AGENT_TWO = 'team-lead-2';
const AGENT_THREE = 'team-lead-3';
const INSTANCE_COUNT = 3;
const TTL_MINUTES = 90;

const createClaimContext = () =>
  createTestContext({ config: createRaceConfig(createTestConfig(), INSTANCE_COUNT) });

const createClaimMarker = ({ agent = AGENT_ONE, kind = 'claim', at = START_TIME, prev } = {}) => ({
  role: 'team-lead',
  agent,
  kind,
  at,
  prev,
});

const createClaimComment = ({ id, createdAt, authorLogin = 'owner-human', ...markerFieldMap }) => ({
  id,
  user: { login: authorLogin },
  created_at: createdAt,
  body: withMarker(createClaimMarker(markerFieldMap)),
});

const seedClaimedIssue = async (ctx, { agent = AGENT_ONE, ...fieldMap } = {}) => {
  const number = ctx.gh.seedIssue(fieldMap);
  const { claimCommentId } = await claimItem(ctx, { number, agent });

  return { number, claimCommentId };
};

const seedStaleClaim = async (ctx) => {
  const { number, claimCommentId } = await seedClaimedIssue(ctx, { labelList: ['story', 'ready'] });

  ctx.gh.seedComment({
    number,
    body: withMarker({
      role: 'team-lead',
      agent: AGENT_ONE,
      kind: 'status',
      phase: 'implement',
      round: 1,
    }),
  });
  ctx.gh.store.branchList.push(`TOOLS-${number}/some-story`, 'TOOLS-999/other');
  ctx.clock.advanceMinutes(TTL_MINUTES + 1);

  return { number, claimCommentId };
};

const seedOrphanLabel = (ctx) => {
  const number = ctx.gh.seedIssue({ title: 'orphan label', labelList: ['in progress'] });

  ctx.gh.seedComment({
    number,
    authorLogin: OUTSIDER_LOGIN,
    body: withMarker(createClaimMarker({ agent: AGENT_THREE })),
  });

  return number;
};

describe('getClaimState', () => {
  const config = createRaceConfig(createTestConfig(), INSTANCE_COUNT);
  const now = new Date('2026-12-20T10:10:00.000Z');

  it('gives the claim to the earliest created_at', () => {
    const { holder } = getClaimState({
      commentList: [
        createClaimComment({ id: 10, createdAt: '2026-12-20T10:00:02Z', agent: AGENT_ONE }),
        createClaimComment({ id: 11, createdAt: '2026-12-20T10:00:01Z', agent: AGENT_TWO }),
        createClaimComment({ id: 12, createdAt: '2026-12-20T10:00:03Z', agent: AGENT_THREE }),
      ],
      config,
      now,
    });

    expect(holder.agent).toBe(AGENT_TWO);
  });

  it('breaks a created_at tie with the lower comment id', () => {
    const { holder, liveList } = getClaimState({
      commentList: [
        createClaimComment({ id: 22, createdAt: '2026-12-20T10:00:01Z', agent: AGENT_ONE }),
        createClaimComment({ id: 21, createdAt: '2026-12-20T10:00:01Z', agent: AGENT_TWO }),
      ],
      config,
      now,
    });

    expect(holder.id).toBe(21);
    expect(liveList.map((claim) => claim.id)).toEqual([21, 22]);
  });

  it('treats a claim as live at exactly the TTL and stale one millisecond later', () => {
    const commentList = [createClaimComment({ id: 1, createdAt: START_TIME, at: START_TIME })];
    const atTtl = new Date(Date.parse(START_TIME) + TTL_MINUTES * 60_000);

    expect(getClaimState({ commentList, config, now: atTtl }).holder.id).toBe(1);

    const stale = getClaimState({ commentList, config, now: new Date(atTtl.getTime() + 1) });

    expect(stale.holder).toBeNull();
    expect(stale.staleList.map((claim) => claim.id)).toEqual([1]);
  });

  it('treats a claim with no readable heartbeat as stale', () => {
    const state = getClaimState({
      commentList: [
        {
          id: 1,
          user: { login: 'owner-human' },
          created_at: START_TIME,
          body: '<!-- afk:role=team-lead agent=team-lead-1 kind=claim -->',
        },
      ],
      config,
      now,
    });

    expect(state.holder).toBeNull();
    expect(state.staleList).toHaveLength(1);
  });

  it('lets a takeover supersede the claim it names, even after that claim is refreshed', () => {
    const state = getClaimState({
      commentList: [
        createClaimComment({
          id: 1,
          createdAt: '2026-12-20T08:00:00Z',
          at: '2026-12-20T10:09:00Z',
        }),
        createClaimComment({
          id: 2,
          createdAt: '2026-12-20T10:05:00Z',
          at: '2026-12-20T10:05:00Z',
          agent: AGENT_TWO,
          kind: 'takeover',
          prev: '1',
        }),
      ],
      config,
      now,
    });

    expect(state.holder.id).toBe(2);
    expect(state.supersededList.map((claim) => claim.id)).toEqual([1]);
  });

  it('ignores released claims and status markers', () => {
    const state = getClaimState({
      commentList: [
        createClaimComment({ id: 1, createdAt: START_TIME, kind: 'report' }),
        createClaimComment({ id: 2, createdAt: START_TIME, kind: 'status' }),
      ],
      config,
      now,
    });

    expect(state).toMatchObject({ holder: null, liveList: [], staleList: [] });
  });

  it('ignores a forged claim by an outsider even when it is the earliest', () => {
    const state = getClaimState({
      commentList: [
        createClaimComment({
          id: 1,
          createdAt: '2026-12-20T09:59:00Z',
          authorLogin: OUTSIDER_LOGIN,
          agent: AGENT_THREE,
        }),
        createClaimComment({ id: 2, createdAt: '2026-12-20T10:00:01Z', agent: AGENT_ONE }),
      ],
      config,
      now,
    });

    expect(state.holder.id).toBe(2);
    expect(state.liveList).toHaveLength(1);
  });

  it('ignores a forged takeover by an outsider that names the live claim', () => {
    const state = getClaimState({
      commentList: [
        createClaimComment({ id: 1, createdAt: '2026-12-20T10:00:01Z', agent: AGENT_ONE }),
        createClaimComment({
          id: 2,
          createdAt: '2026-12-20T10:00:02Z',
          authorLogin: OUTSIDER_LOGIN,
          agent: AGENT_TWO,
          kind: 'takeover',
          prev: '1',
        }),
      ],
      config,
      now,
    });

    expect(state.holder.id).toBe(1);
    expect(state.supersededList).toEqual([]);
  });
});

describe('claimItem', () => {
  it('posts a claim marker, waits rereadSeconds and adds in progress', async () => {
    const ctx = createClaimContext();
    const number = ctx.gh.seedIssue({ labelList: ['story', 'ready'] });
    const sleepList = [];
    const result = await claimItem(
      { ...ctx, sleep: async (milliseconds) => sleepList.push(milliseconds) },
      { number, agent: AGENT_ONE },
    );
    const [comment] = ctx.gh.listStoredComments(number);

    expect(result).toMatchObject({ ok: true, number, agent: AGENT_ONE, kind: 'claim' });
    expect(result.claimCommentId).toBe(comment.id);
    expect(parseMarker(comment.body)).toEqual({
      role: 'team-lead',
      agent: AGENT_ONE,
      kind: 'claim',
      at: START_TIME,
    });
    expect(sleepList).toEqual([5000]);
    expect(ctx.gh.getLabelNameList(number)).toEqual(['story', 'ready', 'in progress']);
  });

  it('loses to an earlier claim that appears during the wait, and deletes its own comment', async () => {
    const ctx = createClaimContext();
    const number = ctx.gh.seedIssue({ labelList: ['story', 'ready'] });
    const result = await claimItem(
      {
        ...ctx,
        sleep: async () => {
          ctx.gh.seedComment({
            number,
            body: withMarker(createClaimMarker({ agent: AGENT_TWO })),
            createdAt: '2026-12-20T09:59:59.000Z',
          });
        },
      },
      { number, agent: AGENT_ONE },
    );

    expect(result).toMatchObject({ ok: false, reason: CLAIM_REASON.LOST });
    expect(result.winner.agent).toBe(AGENT_TWO);
    expect(
      ctx.gh.listStoredComments(number).map((comment) => parseMarker(comment.body).agent),
    ).toEqual([AGENT_TWO]);
    expect(ctx.gh.getLabelNameList(number)).toEqual(['story', 'ready']);
  });

  it('wins against a forged earlier claim posted by an outsider during the wait', async () => {
    const ctx = createClaimContext();
    const number = ctx.gh.seedIssue({ labelList: ['story', 'ready'] });
    const result = await claimItem(
      {
        ...ctx,
        sleep: async () => {
          ctx.gh.seedComment({
            number,
            authorLogin: OUTSIDER_LOGIN,
            body: withMarker(createClaimMarker({ agent: AGENT_TWO })),
            createdAt: '2026-12-20T09:00:00.000Z',
          });
        },
      },
      { number, agent: AGENT_ONE },
    );

    expect(result.ok).toBe(true);
    expect(ctx.gh.getLabelNameList(number)).toContain('in progress');
  });

  it('is not blocked by a forged live claim that an outsider posted beforehand', async () => {
    const ctx = createClaimContext();
    const number = ctx.gh.seedIssue({ labelList: ['story', 'ready'] });

    ctx.gh.seedComment({
      number,
      authorLogin: OUTSIDER_LOGIN,
      body: withMarker(createClaimMarker({ agent: AGENT_TWO })),
    });

    const { ok } = await claimItem(ctx, { number, agent: AGENT_ONE });

    expect(ok).toBe(true);
  });

  it('refuses an item that another agent holds, without posting', async () => {
    const ctx = createClaimContext();
    const number = ctx.gh.seedIssue();

    await claimItem(ctx, { number, agent: AGENT_ONE });

    const result = await claimItem(ctx, { number, agent: AGENT_TWO });

    expect(result).toMatchObject({ ok: false, reason: CLAIM_REASON.HELD });
    expect(result.holder.agent).toBe(AGENT_ONE);
    expect(ctx.gh.listStoredComments(number)).toHaveLength(1);
  });

  it('resumes its own claim with a heartbeat instead of posting a second one', async () => {
    const ctx = createClaimContext();
    const number = ctx.gh.seedIssue();
    const first = await claimItem(ctx, { number, agent: AGENT_ONE });

    ctx.clock.advanceMinutes(20);

    const second = await claimItem(ctx, { number, agent: AGENT_ONE });

    expect(second).toMatchObject({ ok: true, resumed: true, claimCommentId: first.claimCommentId });
    expect(ctx.gh.listStoredComments(number)).toHaveLength(1);
    expect(parseMarker(ctx.gh.listStoredComments(number)[0].body).at).toBe(
      '2026-12-20T10:20:00.000Z',
    );
  });

  it('points at takeover when the only claim is stale', async () => {
    const ctx = createClaimContext();
    const number = ctx.gh.seedIssue();

    await claimItem(ctx, { number, agent: AGENT_ONE });
    ctx.clock.advanceMinutes(TTL_MINUTES + 1);

    const result = await claimItem(ctx, { number, agent: AGENT_TWO });

    expect(result).toMatchObject({ ok: false, reason: CLAIM_REASON.STALE_CLAIM });
    expect(result.staleClaim.agent).toBe(AGENT_ONE);
  });

  it('refuses a closed issue', async () => {
    const ctx = createClaimContext();
    const number = ctx.gh.seedIssue({ state: 'closed' });

    expect(await claimItem(ctx, { number, agent: AGENT_ONE })).toMatchObject({
      ok: false,
      reason: CLAIM_REASON.CLOSED,
    });
    expect(ctx.gh.store.writeList).toEqual([]);
  });

  it('gives exactly one winner when three instances race', async () => {
    const ctx = createClaimContext();
    const number = ctx.gh.seedIssue();
    const resultList = await Promise.all(
      [AGENT_ONE, AGENT_TWO, AGENT_THREE].map((agent) => claimItem(ctx, { number, agent })),
    );
    const winnerList = resultList.filter((result) => result.ok);

    expect(winnerList).toHaveLength(1);
    expect(ctx.gh.listStoredComments(number)).toHaveLength(1);
    expect(parseMarker(ctx.gh.listStoredComments(number)[0].body).agent).toBe(winnerList[0].agent);
  });
});

describe('heartbeatClaim', () => {
  it('edits only the at value of the claim comment', async () => {
    const ctx = createClaimContext();
    const number = ctx.gh.seedIssue();
    const { claimCommentId } = await claimItem(ctx, { number, agent: AGENT_ONE });

    ctx.clock.advanceMinutes(30);

    expect(await heartbeatClaim(ctx, { number, agent: AGENT_ONE })).toEqual({
      ok: true,
      number,
      agent: AGENT_ONE,
      claimCommentId,
      at: '2026-12-20T10:30:00.000Z',
    });
    expect(ctx.gh.listStoredComments(number)[0].body).toBe(
      '<!-- afk:role=team-lead agent=team-lead-1 kind=claim at=2026-12-20T10:30:00.000Z -->\nClaimed by team-lead-1.',
    );
  });

  it('keeps the claim alive past the original TTL', async () => {
    const ctx = createClaimContext();
    const number = ctx.gh.seedIssue();

    await claimItem(ctx, { number, agent: AGENT_ONE });
    ctx.clock.advanceMinutes(60);
    await heartbeatClaim(ctx, { number, agent: AGENT_ONE });
    ctx.clock.advanceMinutes(60);

    expect(await claimItem(ctx, { number, agent: AGENT_TWO })).toMatchObject({
      reason: CLAIM_REASON.HELD,
    });
  });

  it('reports no-claim for an agent that never claimed', async () => {
    const ctx = createClaimContext();
    const number = ctx.gh.seedIssue();

    expect(await heartbeatClaim(ctx, { number, agent: AGENT_ONE })).toMatchObject({
      ok: false,
      reason: CLAIM_REASON.NO_CLAIM,
    });
  });
});

describe('parseUiFlag', () => {
  it.each([
    ['Implemented.\nUI: no', 'no'],
    ['UI: YES\nKNOWLEDGE-DELTA: none', 'yes'],
    ['UI: yes\nRe-checked after the fix.\nUI: no', 'no'],
    ['UI: no\nUI: yes', 'yes'],
    ['No UI line here (UI: no inline).', null],
    ['', null],
  ])('reads the last UI line of %j as %s', (body, expected) => {
    expect(parseUiFlag(body)).toBe(expected);
  });
});

describe('takeoverClaim', () => {
  it('looks for the branch with the prefix of the config', async () => {
    const ctx = createTestContext({
      config: createRaceConfig(createTestConfig({ project: OTHER_PROJECT }), INSTANCE_COUNT),
    });
    const { number } = await seedStaleClaim(ctx);

    ctx.gh.store.branchList.push(
      `DOCKET-${number}/some-story`,
      `DOCKET-${number}0/other`,
      `TOOLS-${number}/foreign`,
    );

    expect(await takeoverClaim(ctx, { number, agent: AGENT_TWO })).toMatchObject({
      ok: true,
      branchList: [`DOCKET-${number}/some-story`],
    });
  });

  it('posts kind=takeover with prev and continues from the branch and last status', async () => {
    const ctx = createClaimContext();
    const { number, claimCommentId } = await seedStaleClaim(ctx);
    const result = await takeoverClaim(ctx, { number, agent: AGENT_TWO });
    const takeoverComment = ctx.gh.listStoredComments(number).at(-1);

    expect(result).toMatchObject({
      ok: true,
      kind: 'takeover',
      agent: AGENT_TWO,
      previousClaim: { commentId: claimCommentId, agent: AGENT_ONE },
      lastStatus: { agent: AGENT_ONE, phase: 'implement', round: 1 },
      branchList: [`TOOLS-${number}/some-story`],
    });
    expect(parseMarker(takeoverComment.body)).toMatchObject({
      kind: 'takeover',
      agent: AGENT_TWO,
      prev: String(claimCommentId),
    });
    expect(ctx.gh.listStoredComments(number)).toHaveLength(3);
    expect(ctx.gh.getLabelNameList(number)).toContain('in progress');
  });

  it('continues a story without UI at the pull request, not at the local review (T-144)', async () => {
    const ctx = createClaimContext();
    const { number } = await seedStaleClaim(ctx);

    ctx.gh.seedComment({
      number,
      body: withMarker(
        { role: 'team-lead', agent: AGENT_ONE, kind: 'status', phase: 'review', round: 1 },
        'Implemented.\nUI: no',
      ),
    });

    const { lastStatus } = await takeoverClaim(ctx, { number, agent: AGENT_TWO });

    expect(lastStatus).toMatchObject({ phase: 'pr', round: null, carriedLineList: ['UI: no'] });
  });

  it('tells the old holder it was superseded when it tries to heartbeat', async () => {
    const ctx = createClaimContext();
    const { number } = await seedStaleClaim(ctx);

    await takeoverClaim(ctx, { number, agent: AGENT_TWO });

    expect(await heartbeatClaim(ctx, { number, agent: AGENT_ONE })).toMatchObject({
      ok: false,
      reason: CLAIM_REASON.SUPERSEDED,
      holder: { agent: AGENT_TWO },
    });
  });

  it('refuses while the claim is still live', async () => {
    const ctx = createClaimContext();
    const number = ctx.gh.seedIssue();

    await claimItem(ctx, { number, agent: AGENT_ONE });
    ctx.clock.advanceMinutes(TTL_MINUTES - 1);

    expect(await takeoverClaim(ctx, { number, agent: AGENT_TWO })).toMatchObject({
      ok: false,
      reason: CLAIM_REASON.HELD,
    });
    expect(ctx.gh.listStoredComments(number)).toHaveLength(1);
  });

  it('refuses when there is nothing to take over', async () => {
    const ctx = createClaimContext();
    const number = ctx.gh.seedIssue();

    expect(await takeoverClaim(ctx, { number, agent: AGENT_TWO })).toMatchObject({
      ok: false,
      reason: CLAIM_REASON.NOTHING_TO_TAKE_OVER,
    });
  });

  it('gives one winner when two instances take over the same stale claim', async () => {
    const ctx = createClaimContext();
    const { number } = await seedStaleClaim(ctx);
    const resultList = await Promise.all(
      [AGENT_TWO, AGENT_THREE].map((agent) => takeoverClaim(ctx, { number, agent })),
    );

    expect(resultList.filter((result) => result.ok)).toHaveLength(1);
    expect(
      ctx.gh
        .listStoredComments(number)
        .filter((comment) => parseMarker(comment.body).kind === 'takeover'),
    ).toHaveLength(1);
  });
});

describe('releaseClaim', () => {
  it('turns the claim marker into a report and removes in progress', async () => {
    const ctx = createClaimContext();
    const { number, claimCommentId } = await seedClaimedIssue(ctx, {
      labelList: ['story', 'ready'],
    });
    const result = await releaseClaim(ctx, { number, agent: AGENT_ONE, reason: 'needs input' });
    const [comment] = ctx.gh.listStoredComments(number);

    expect(result).toEqual({
      ok: true,
      number,
      agent: AGENT_ONE,
      claimCommentId,
      labelRemoved: true,
    });
    expect(parseMarker(comment.body).kind).toBe('report');
    expect(comment.body).toContain('Released by team-lead-1: needs input.');
    expect(ctx.gh.getLabelNameList(number)).toEqual(['story', 'ready']);

    const { ok } = await claimItem(ctx, { number, agent: AGENT_TWO });

    expect(ok).toBe(true);
  });

  it('reports no-claim when the agent holds nothing', async () => {
    const ctx = createClaimContext();
    const number = ctx.gh.seedIssue();

    expect(await releaseClaim(ctx, { number, agent: AGENT_ONE })).toMatchObject({
      ok: false,
      reason: CLAIM_REASON.NO_CLAIM,
    });
  });
});

describe('reapClaims', () => {
  it('lists stale claims and in progress labels without a claim, and leaves live ones out', async () => {
    const ctx = createClaimContext();
    const { number: staleNumber } = await seedClaimedIssue(ctx, { title: 'stale story' });

    ctx.clock.advanceMinutes(TTL_MINUTES + 10);
    await seedClaimedIssue(ctx, { title: 'live story', agent: AGENT_TWO });

    const orphanNumber = seedOrphanLabel(ctx);
    const writeCountBefore = ctx.gh.store.writeList.length;
    const result = await reapClaims(ctx);

    expect(result.staleClaimList).toEqual([
      expect.objectContaining({
        number: staleNumber,
        agent: AGENT_ONE,
        minutesSinceHeartbeat: TTL_MINUTES + 10,
      }),
    ]);
    expect(result.orphanLabelList).toEqual([{ number: orphanNumber, title: 'orphan label' }]);
    expect(ctx.gh.store.writeList).toHaveLength(writeCountBefore);
  });
});

describe('claim.mjs command line', () => {
  it('prints the planned gh calls of a claim in dry-run mode without sleeping or writing', async () => {
    const ctx = createClaimContext();
    const number = ctx.gh.seedIssue({ labelList: ['story', 'ready'] });
    const dryRunCtx = {
      ...ctx,
      gh: ctx.gh.asDryRun(),
      sleep: async () => {
        throw new Error('dry-run must not sleep');
      },
    };
    const { output, exitCode } = await runMain(
      (argList) => main(argList, () => dryRunCtx),
      ['claim', String(number), '--agent', AGENT_ONE, '--dry-run'],
    );

    expect(exitCode).toBe(EXIT_CODE.OK);
    expect(output.ok).toBe(true);
    expect(output.plannedCallList).toEqual([
      {
        call: 'createComment',
        argList: [
          number,
          `<!-- afk:role=team-lead agent=team-lead-1 kind=claim at=${START_TIME} -->\nClaimed by team-lead-1.`,
        ],
      },
      { call: 'addLabels', argList: [number, ['in progress']] },
    ]);
    expect(ctx.gh.store.writeList).toEqual([]);
  });

  it('exits with the refusal code when the item is held', async () => {
    const ctx = createClaimContext();
    const number = ctx.gh.seedIssue();

    await claimItem(ctx, { number, agent: AGENT_ONE });

    const { output, exitCode } = await runMain(
      (argList) => main(argList, () => ctx),
      ['claim', String(number), '--agent', AGENT_TWO],
    );

    expect(exitCode).toBe(EXIT_CODE.REFUSED);
    expect(output.reason).toBe(CLAIM_REASON.HELD);
  });

  it('exits with the usage code for an unknown command or a missing agent', async () => {
    const ctx = createClaimContext();
    const getExitCode = async (argList) => {
      const { exitCode } = await runMain((list) => main(list, () => ctx), argList);

      return exitCode;
    };

    expect(await getExitCode(['steal', '1', '--agent', AGENT_ONE])).toBe(EXIT_CODE.USAGE);
    expect(await getExitCode(['claim', '1'])).toBe(EXIT_CODE.USAGE);
    expect(await getExitCode(['claim', 'abc', '--agent', AGENT_ONE])).toBe(EXIT_CODE.USAGE);
  });
});
