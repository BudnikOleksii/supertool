import { parseArgs } from 'node:util';

import { EMPTY_LENGTH } from '../ops/changed-areas.mjs';
import { MS_PER_SECOND } from '../ops/machine-lock.mjs';
import { createUsageError, EXIT_CODE, parseItemNumber, runCli } from './cli.mjs';
import { editComment, postComment } from './comment.mjs';
import { LAST_INDEX, MS_PER_MINUTE } from './constants.mjs';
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
const CLAIM_KIND_SET = new Set([CLAIM_KIND, TAKEOVER_KIND]);
const OPEN_STATE = 'open';
// What the implementer reported and later phases read: a status written by a claim has to keep it.
const CARRIED_LINE_PATTERN = /^[ \t]*(?:UI|KNOWLEDGE-DELTA):.*$/gim;
const UI_LINE_PATTERN = /^[ \t]*UI:[ \t]*(?<flag>yes|no)\b/gim;
const NO_UI_FLAG = 'no';
const REVIEW_PHASE = 'review';
const PULL_REQUEST_PHASE = 'pr';
const COMMAND_SET = new Set(['claim', 'heartbeat', 'takeover', 'release', 'reap']);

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
    .filter(({ marker }) => CLAIM_KIND_SET.has(marker.kind))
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
  const [holder = null] = liveList;

  return {
    holder,
    liveList,
    staleList: activeList.filter((claim) => !checkIsLive(claim)),
    supersededList: claimList.filter((claim) => supersededIdSet.has(claim.id)),
  };
};

const listCarriedLineList = (body) =>
  (body.match(CARRIED_LINE_PATTERN) ?? []).map((line) => line.trim());

export const parseUiFlag = (body) => {
  const match = [...(body ?? '').matchAll(UI_LINE_PATTERN)].at(LAST_INDEX);

  return match === undefined ? null : match.groups.flag.toLowerCase();
};

// T-144: a story without UI has no local review; without a UI line nobody knows, so it is reviewed.
const checkSkipsLocalReview = ({ comment, marker }) =>
  marker.phase === REVIEW_PHASE && parseUiFlag(comment.body) === NO_UI_FLAG;

const convertToCounter = (value) => (value === undefined ? null : Number(value));

const getNextStep = (status) =>
  checkSkipsLocalReview(status)
    ? { phase: PULL_REQUEST_PHASE, round: null, attempt: null }
    : {
        phase: status.marker.phase ?? null,
        round: convertToCounter(status.marker.round),
        attempt: convertToCounter(status.marker.attempt),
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

  const carriedLineList = listCarriedLineList(latest.comment.body);

  return {
    commentId: latest.comment.id,
    agent: latest.marker.agent,
    ...getNextStep(latest),
    ...(carriedLineList.length === EMPTY_LENGTH ? {} : { carriedLineList }),
  };
};

const includeOwnComment = ({ commentList, posted, config, now }) => {
  if (commentList.some((comment) => comment.id === posted.id)) {
    return commentList;
  }

  const [login] = config.humans;

  return [...commentList, { created_at: now.toISOString(), user: { login }, ...posted }];
};

const readClaimState = async ({ gh, config, now }, number) => {
  const commentList = await gh.listComments(number);

  return { commentList, ...getClaimState({ commentList, config, now: now() }) };
};

const postClaim = async (ctx, { number, role, agent, kind, prev, body }) => {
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

  return { posted, commentList, holder };
};

const addInProgressLabel = async (ctx, { number, claimCommentId }) => {
  try {
    await moveLabel(ctx, {
      number,
      from: NO_LABEL,
      to: 'inProgress',
      via: TRANSITION_VIA.CLAIM,
    });
  } catch (error) {
    await ctx.gh.deleteComment(claimCommentId);

    throw error;
  }
};

const acquire = async (ctx, claim) => {
  const { number, agent, kind } = claim;
  const { posted, commentList, holder } = await postClaim(ctx, claim);

  if (holder?.id !== posted.id) {
    await ctx.gh.deleteComment(posted.id);

    return { ok: false, reason: CLAIM_REASON.LOST, winner: summarizeClaim(holder) };
  }

  await addInProgressLabel(ctx, { number, claimCommentId: posted.id });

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

const refreshOwnClaim = async (ctx, { number, claim }) => {
  const refreshed = await refreshClaim(ctx, { claim });

  return { ...refreshed, number };
};

const refuseClosedItem = async (ctx, number) => {
  const issue = await ctx.gh.getIssue(number);

  return issue.state === OPEN_STATE ? null : { ok: false, number, reason: CLAIM_REASON.CLOSED };
};

const createHeldRefusal = ({ number, holder }) => ({
  ok: false,
  number,
  reason: CLAIM_REASON.HELD,
  holder: summarizeClaim(holder),
});

const claimFreeItem = async (ctx, { number, role, agent, state }) => {
  const ownClaim = findOwnClaim(state, agent);

  if (ownClaim !== null) {
    const refreshed = await refreshOwnClaim(ctx, { number, claim: ownClaim });

    return { ...refreshed, resumed: true };
  }

  const staleClaim = state.staleList.at(LAST_INDEX);

  if (staleClaim !== undefined) {
    return {
      ok: false,
      number,
      reason: CLAIM_REASON.STALE_CLAIM,
      staleClaim: summarizeClaim(staleClaim),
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

export const claimItem = async (ctx, { number, agent }) => {
  const { role } = assertAgentId(agent, ctx.config);
  const closedRefusal = await refuseClosedItem(ctx, number);

  if (closedRefusal !== null) {
    return closedRefusal;
  }

  const state = await readClaimState(ctx, number);

  if (state.holder !== null && state.holder.agent !== agent) {
    return createHeldRefusal({ number, holder: state.holder });
  }

  return claimFreeItem(ctx, { number, role, agent, state });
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
    return createHeldRefusal({ number, holder: state.holder });
  }

  return refreshOwnClaim(ctx, { number, claim: ownClaim });
};

const takeOverStaleClaim = async (ctx, { number, role, agent, staleClaim }) => {
  if (staleClaim.agent === agent) {
    const refreshed = await refreshOwnClaim(ctx, { number, claim: staleClaim });

    return { ...refreshed, resumed: true };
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

export const takeoverClaim = async (ctx, { number, agent }) => {
  const { role } = assertAgentId(agent, ctx.config);
  const closedRefusal = await refuseClosedItem(ctx, number);

  if (closedRefusal !== null) {
    return closedRefusal;
  }

  const { holder, staleList } = await readClaimState(ctx, number);

  if (holder !== null) {
    return createHeldRefusal({ number, holder });
  }

  const staleClaim = staleList.at(LAST_INDEX);

  return staleClaim === undefined
    ? { ok: false, number, reason: CLAIM_REASON.NOTHING_TO_TAKE_OVER }
    : takeOverStaleClaim(ctx, { number, role, agent, staleClaim });
};

const removeInProgressLabel = async (ctx, { number, agent, state }) => {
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

  return shouldRemoveLabel;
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

  const labelRemoved = await removeInProgressLabel(ctx, { number, agent, state });

  return { ok: true, number, agent, claimCommentId: ownClaim.id, labelRemoved };
};

const readReapReport = async (ctx, { number, title }) => {
  const { holder, staleList, commentList } = await readClaimState(ctx, number);
  const staleClaim = staleList.at(LAST_INDEX);

  if (holder !== null) {
    return {};
  }

  if (staleClaim === undefined) {
    return { orphanLabel: { number, title } };
  }

  const heartbeatMs = Date.parse(staleClaim.at ?? staleClaim.created_at);

  return {
    staleClaim: {
      number,
      title,
      ...summarizeClaim(staleClaim),
      minutesSinceHeartbeat: Math.floor((ctx.now().getTime() - heartbeatMs) / MS_PER_MINUTE),
      lastStatus: getLastStatus({ commentList, config: ctx.config }),
    },
  };
};

export const reapClaims = async (ctx) => {
  const { gh, config } = ctx;
  const itemList = await gh.listIssues({ labelList: [config.labels.inProgress] });
  const reportList = [];

  for (const item of itemList) {
    reportList.push(await readReapReport(ctx, item));
  }

  return {
    ok: true,
    ttlMinutes: config.claim.ttlMinutes,
    staleClaimList: reportList.map(({ staleClaim }) => staleClaim).filter(Boolean),
    orphanLabelList: reportList.map(({ orphanLabel }) => orphanLabel).filter(Boolean),
  };
};

const ACTION_MAP = {
  claim: claimItem,
  heartbeat: heartbeatClaim,
  takeover: takeoverClaim,
  release: releaseClaim,
};

const USAGE =
  'usage: claim.mjs claim|heartbeat|takeover|release <issue-or-pr> --agent <role>-<n> [--reason <text>] [--dry-run] | reap';

const runItemCommand = async (ctx, { command, target, values }) => {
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

  if (!COMMAND_SET.has(command)) {
    throw createUsageError(USAGE);
  }

  const ctx = createCtx({ dryRun: values['dry-run'] });

  return command === 'reap'
    ? { output: await reapClaims(ctx) }
    : runItemCommand(ctx, { command, target, values });
};

if (import.meta.main) {
  await runCli(main);
}
