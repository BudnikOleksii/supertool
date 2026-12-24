import { parseArgs } from 'node:util';

import { createUsageError, EXIT_CODE, parseItemNumber, runCli } from './cli.mjs';
import { editComment, postComment } from './comment.mjs';
import { createContext, withDryRunReport } from './context.mjs';
import { checkHasLabelKey, moveLabel, NO_LABEL, TRANSITION_VIA } from './labels.mjs';
import {
  assertAgentId,
  compareCommentOrder,
  findLatestMarkerComment,
  listAgentCommentList,
  stripMarker,
} from './markers.mjs';
import { getStoryBranchPrefix } from './requirements.mjs';

export const CLAIM_REASON = {
  CLOSED: 'closed',
  HELD: 'held',
  LOST: 'lost',
  STALE_CLAIM: 'stale-claim',
  NO_CLAIM: 'no-claim',
  SUPERSEDED: 'superseded',
  NOTHING_TO_TAKE_OVER: 'nothing-to-take-over',
};

const CLAIM_KIND = 'claim';
const TAKEOVER_KIND = 'takeover';
const REPORT_KIND = 'report';
const STATUS_KIND = 'status';
const CLAIM_KIND_LIST = [CLAIM_KIND, TAKEOVER_KIND];
const OPEN_STATE = 'open';
const MS_PER_SECOND = 1000;
const MS_PER_MINUTE = 60_000;
const COMMAND_LIST = ['claim', 'heartbeat', 'takeover', 'release', 'reap'];

const convertToClaim = ({ comment, marker }) => ({
  id: comment.id,
  created_at: comment.created_at,
  agent: marker.agent,
  role: marker.role,
  kind: marker.kind,
  at: marker.at ?? null,
  prev: marker.prev ?? null,
  marker,
  body: comment.body,
});

const summarizeClaim = (claim) => {
  if (claim === null || claim === undefined) {
    return null;
  }

  return {
    commentId: claim.id,
    agent: claim.agent,
    kind: claim.kind,
    at: claim.at,
    createdAt: claim.created_at,
  };
};

export const getClaimState = ({ commentList, config, now }) => {
  const ttlMs = config.claim.ttlMinutes * MS_PER_MINUTE;
  const claimList = listAgentCommentList(commentList, config.humans)
    .filter(({ marker }) => CLAIM_KIND_LIST.includes(marker.kind))
    .map(convertToClaim);
  const supersededIdSet = new Set(
    claimList
      .filter((claim) => claim.kind === TAKEOVER_KIND && claim.prev !== null)
      .map((claim) => Number(claim.prev)),
  );
  const checkIsLive = (claim) => {
    const heartbeatMs = Date.parse(claim.at ?? '');

    return Number.isFinite(heartbeatMs) && now.getTime() - heartbeatMs <= ttlMs;
  };
  const activeList = claimList
    .filter((claim) => !supersededIdSet.has(claim.id))
    .toSorted(compareCommentOrder);
  const liveList = activeList.filter(checkIsLive);

  return {
    holder: liveList[0] ?? null,
    liveList,
    staleList: activeList.filter((claim) => !checkIsLive(claim)),
    supersededList: claimList.filter((claim) => supersededIdSet.has(claim.id)),
  };
};

export const getLastStatus = ({ commentList, config }) => {
  const latest = findLatestMarkerComment(
    commentList,
    config.humans,
    (marker) => marker.kind === STATUS_KIND,
  );

  if (latest === null) {
    return null;
  }

  return {
    commentId: latest.comment.id,
    agent: latest.marker.agent,
    phase: latest.marker.phase ?? null,
    round: latest.marker.round === undefined ? null : Number(latest.marker.round),
    attempt: latest.marker.attempt === undefined ? null : Number(latest.marker.attempt),
  };
};

const includeOwnComment = ({ commentList, posted, config, now }) => {
  if (commentList.some((comment) => comment.id === posted.id)) {
    return commentList;
  }

  return [
    ...commentList,
    { created_at: now.toISOString(), user: { login: config.humans[0] }, ...posted },
  ];
};

const readClaimState = async ({ gh, config, now }, number) => {
  const commentList = await gh.listComments(number);

  return { commentList, ...getClaimState({ commentList, config, now: now() }) };
};

const acquire = async (ctx, { number, role, agent, kind, prev, body }) => {
  const { gh, config, now, sleep } = ctx;
  const postedAt = now();
  const posted = await postComment(ctx, {
    number,
    marker: { role, agent, kind, at: postedAt.toISOString(), prev },
    body,
  });

  if (!gh.dryRun) {
    await sleep(config.claim.rereadSeconds * MS_PER_SECOND);
  }

  const commentList = includeOwnComment({
    commentList: await gh.listComments(number),
    posted,
    config,
    now: postedAt,
  });
  const { holder } = getClaimState({ commentList, config, now: now() });

  if (holder?.id !== posted.id) {
    await gh.deleteComment(posted.id);

    return { ok: false, reason: CLAIM_REASON.LOST, winner: summarizeClaim(holder) };
  }

  try {
    await moveLabel(ctx, {
      number,
      from: NO_LABEL,
      to: 'inProgress',
      via: TRANSITION_VIA.CLAIM,
    });
  } catch (error) {
    await gh.deleteComment(posted.id);

    throw error;
  }

  return { ok: true, number, agent, kind, claimCommentId: posted.id, commentList };
};

const refreshClaim = async (ctx, { claim }) => {
  const at = ctx.now().toISOString();

  await editComment(ctx, {
    commentId: claim.id,
    marker: { ...claim.marker, at },
    body: stripMarker(claim.body),
  });

  return { ok: true, agent: claim.agent, claimCommentId: claim.id, at };
};

const findOwnClaim = (state, agent) =>
  [...state.liveList, ...state.staleList].findLast((claim) => claim.agent === agent) ?? null;

export const claimItem = async (ctx, { number, agent }) => {
  const { role } = assertAgentId(agent, ctx.config);
  const issue = await ctx.gh.getIssue(number);

  if (issue.state !== OPEN_STATE) {
    return { ok: false, number, reason: CLAIM_REASON.CLOSED };
  }

  const state = await readClaimState(ctx, number);

  if (state.holder !== null && state.holder.agent !== agent) {
    return {
      ok: false,
      number,
      reason: CLAIM_REASON.HELD,
      holder: summarizeClaim(state.holder),
    };
  }

  const ownClaim = findOwnClaim(state, agent);

  if (ownClaim !== null) {
    return { ...(await refreshClaim(ctx, { claim: ownClaim })), number, resumed: true };
  }

  if (state.staleList.length > 0) {
    return {
      ok: false,
      number,
      reason: CLAIM_REASON.STALE_CLAIM,
      staleClaim: summarizeClaim(state.staleList.at(-1)),
    };
  }

  const { commentList: _commentList, ...result } = await acquire(ctx, {
    number,
    role,
    agent,
    kind: CLAIM_KIND,
    body: `Claimed by ${agent}.`,
  });

  return { number, ...result };
};

export const heartbeatClaim = async (ctx, { number, agent }) => {
  assertAgentId(agent, ctx.config);

  const state = await readClaimState(ctx, number);
  const ownClaim = findOwnClaim(state, agent);

  if (ownClaim === null) {
    const wasSuperseded = state.supersededList.some((claim) => claim.agent === agent);

    return {
      ok: false,
      number,
      reason: wasSuperseded ? CLAIM_REASON.SUPERSEDED : CLAIM_REASON.NO_CLAIM,
      holder: summarizeClaim(state.holder),
    };
  }

  if (state.holder !== null && state.holder.id !== ownClaim.id) {
    return {
      ok: false,
      number,
      reason: CLAIM_REASON.HELD,
      holder: summarizeClaim(state.holder),
    };
  }

  return { ...(await refreshClaim(ctx, { claim: ownClaim })), number };
};

export const takeoverClaim = async (ctx, { number, agent }) => {
  const { role } = assertAgentId(agent, ctx.config);
  const issue = await ctx.gh.getIssue(number);

  if (issue.state !== OPEN_STATE) {
    return { ok: false, number, reason: CLAIM_REASON.CLOSED };
  }

  const state = await readClaimState(ctx, number);

  if (state.holder !== null) {
    return {
      ok: false,
      number,
      reason: CLAIM_REASON.HELD,
      holder: summarizeClaim(state.holder),
    };
  }

  const staleClaim = state.staleList.at(-1);

  if (staleClaim === undefined) {
    return { ok: false, number, reason: CLAIM_REASON.NOTHING_TO_TAKE_OVER };
  }

  if (staleClaim.agent === agent) {
    return { ...(await refreshClaim(ctx, { claim: staleClaim })), number, resumed: true };
  }

  const { commentList, ...result } = await acquire(ctx, {
    number,
    role,
    agent,
    kind: TAKEOVER_KIND,
    prev: String(staleClaim.id),
    body: `Taken over by ${agent} from ${staleClaim.agent}, whose last heartbeat was ${staleClaim.at}.`,
  });

  if (!result.ok) {
    return { number, ...result };
  }

  return {
    ...result,
    previousClaim: summarizeClaim(staleClaim),
    lastStatus: getLastStatus({ commentList, config: ctx.config }),
    branchList: await ctx.gh.listMatchingBranches(getStoryBranchPrefix(ctx.config, number)),
  };
};

export const releaseClaim = async (ctx, { number, agent, reason }) => {
  assertAgentId(agent, ctx.config);

  const state = await readClaimState(ctx, number);
  const ownClaim = findOwnClaim(state, agent);

  if (ownClaim === null) {
    return { ok: false, number, reason: CLAIM_REASON.NO_CLAIM };
  }

  const releaseNote = reason === undefined ? '' : `: ${reason}`;

  await editComment(ctx, {
    commentId: ownClaim.id,
    marker: { ...ownClaim.marker, kind: REPORT_KIND },
    body: `${stripMarker(ownClaim.body).trimEnd()}\n\nReleased by ${agent}${releaseNote}.`,
  });

  const isHeldByAnother = state.liveList.some((claim) => claim.agent !== agent);
  const issue = await ctx.gh.getIssue(number);
  const shouldRemoveLabel = !isHeldByAnother && checkHasLabelKey(issue, ctx.config, 'inProgress');

  if (shouldRemoveLabel) {
    await moveLabel(ctx, {
      number,
      from: 'inProgress',
      to: NO_LABEL,
      via: TRANSITION_VIA.CLAIM,
    });
  }

  return {
    ok: true,
    number,
    agent,
    claimCommentId: ownClaim.id,
    labelRemoved: shouldRemoveLabel,
  };
};

export const reapClaims = async (ctx) => {
  const { gh, config, now } = ctx;
  const itemList = await gh.listIssues({ labelList: [config.labels.inProgress] });
  const staleClaimList = [];
  const orphanLabelList = [];

  for (const item of itemList) {
    const state = await readClaimState(ctx, item.number);

    if (state.holder !== null) {
      continue;
    }

    const staleClaim = state.staleList.at(-1);

    if (staleClaim === undefined) {
      orphanLabelList.push({ number: item.number, title: item.title });
      continue;
    }

    staleClaimList.push({
      number: item.number,
      title: item.title,
      ...summarizeClaim(staleClaim),
      minutesSinceHeartbeat: Math.floor(
        (now().getTime() - Date.parse(staleClaim.at ?? staleClaim.created_at)) / MS_PER_MINUTE,
      ),
      lastStatus: getLastStatus({ commentList: state.commentList, config }),
    });
  }

  return { ok: true, ttlMinutes: config.claim.ttlMinutes, staleClaimList, orphanLabelList };
};

const ACTION_MAP = {
  claim: claimItem,
  heartbeat: heartbeatClaim,
  takeover: takeoverClaim,
  release: releaseClaim,
};

const USAGE =
  'usage: claim.mjs claim|heartbeat|takeover|release <issue-or-pr> --agent <role>-<n> [--reason <text>] [--dry-run] | reap';

export const main = async (argList, createCtx = createContext) => {
  const { values, positionals } = parseArgs({
    args: argList,
    allowPositionals: true,
    options: {
      agent: { type: 'string' },
      reason: { type: 'string' },
      'dry-run': { type: 'boolean', default: false },
    },
  });
  const [command, target] = positionals;

  if (!COMMAND_LIST.includes(command)) {
    throw createUsageError(USAGE);
  }

  const ctx = createCtx({ dryRun: values['dry-run'] });

  if (command === 'reap') {
    return { output: await reapClaims(ctx) };
  }

  if (target === undefined || values.agent === undefined) {
    throw createUsageError(USAGE);
  }

  const result = await ACTION_MAP[command](ctx, {
    number: parseItemNumber(target, 'issue-or-pr'),
    agent: values.agent,
    reason: values.reason,
  });

  return {
    output: withDryRunReport(ctx, result),
    exitCode: result.ok ? EXIT_CODE.OK : EXIT_CODE.REFUSED,
  };
};

if (import.meta.main) {
  await runCli(main);
}
