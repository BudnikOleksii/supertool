import { parseArgs } from 'node:util';

import { getClaimState, getLastStatus } from './claim.mjs';
import { createUsageError, parseItemNumber, runCli } from './cli.mjs';
import { LAST_INDEX } from './constants.mjs';
import { createContext, PINNED_ITEM_ENV_NAME, withDryRunReport } from './context.mjs';
import { checkIsForkHead } from './gates.mjs';
import { checkHasLabelKey, checkIsInputAnswered, checkIsLabelAppliedByHuman } from './labels.mjs';
import { assertAgentId, checkIsTrustedLogin } from './markers.mjs';
import { getMergeability, MERGEABILITY, rereadUntilMergeabilityKnown } from './mergeability.mjs';
import {
  checkIsCurrentVerdict,
  readPullRequirements,
  REQUIREMENT_REASON,
} from './requirements.mjs';
import { findLatestReview, summarizeReview } from './review.mjs';
import { unblockStories } from './unblock.mjs';

export const ITEM_TYPE = {
  ISSUE: 'issue',
  PULL: 'pull',
};

export const SKIP_REASON = {
  UNTRUSTED_AUTHOR: 'untrusted-author',
  NEEDS_HUMAN: 'needs-human',
  NEEDS_INPUT: 'needs-input',
  CLAIMED: 'claimed-by-another-agent',
  ORPHAN_LABEL: 'in-progress-label-without-claim',
  NOT_HUMAN_LABELED: 'human-only-label-not-applied-by-human',
  DRAFT: 'draft',
  FORK_HEAD: 'fork-head',
  REVIEWED: 'head-sha-already-reviewed',
  NO_CRITERIA: REQUIREMENT_REASON.NO_CRITERIA,
  MERGE_CONFLICT: 'merge-conflict',
};

export const ROLE_QUEUE_MAP = {
  'concept-reviewer': { type: ITEM_TYPE.ISSUE, labelKeyList: ['propose'] },
  'product-manager': {
    type: ITEM_TYPE.ISSUE,
    // The role moves a concept from the first label to the second one when it starts.
    labelKeyList: [],
    anyLabelKeyList: ['approvedConcept', 'inDiscovery'],
    humanOnlyLabelKey: 'approvedConcept',
    holdsClosedItems: true,
  },
  'team-lead': {
    type: ITEM_TYPE.ISSUE,
    labelKeyList: ['story', 'ready'],
    unblockFirst: true,
    holdsClosedItems: true,
  },
  'code-reviewer': {
    type: ITEM_TYPE.PULL,
    labelKeyList: [],
    excludedLabelKeyList: ['prd'],
    reviewsHeadSha: true,
    reviewsNeedsHuman: true,
    reviewsStoryItems: true,
  },
  'prd-reviewer': { type: ITEM_TYPE.PULL, labelKeyList: ['prd'], reviewsHeadSha: true },
  researcher: { backpressure: { limitKey: 'ideas', labelKeyList: ['propose', 'initialConcept'] } },
  'bug-hunter': { backpressure: { limitKey: 'bugs', labelKeyList: ['bug'] } },
};

// An approved concept keeps the label "initial concept", but it waits for nobody's opinion.
const DECIDED_CONCEPT_LABEL_KEY_LIST = ['approvedConcept', 'inDiscovery'];
const CLOSED_STATE = 'closed';
const GATE_PHASE = 'gate';
const GATE_FIRST_PHASE_SET = new Set(['fix', GATE_PHASE, 'merge']);

export const buildResume = (lastStatus) => {
  const isGateFirst = GATE_FIRST_PHASE_SET.has(lastStatus.phase);

  return {
    phase: isGateFirst ? GATE_PHASE : lastStatus.phase,
    ...(isGateFirst && lastStatus.phase !== GATE_PHASE ? { lastPhase: lastStatus.phase } : {}),
    statusCommentId: lastStatus.commentId,
    ...(lastStatus.carriedLineList === undefined
      ? {}
      : { carriedLineList: lastStatus.carriedLineList }),
  };
};

const getItemType = (item) => (item.pull_request === undefined ? ITEM_TYPE.ISSUE : ITEM_TYPE.PULL);

const summarizeItem = (item) => ({
  number: item.number,
  type: getItemType(item),
  title: item.title,
  createdAt: item.created_at,
  labelList: item.labels.map((label) => label.name),
  ...(item.state === CLOSED_STATE ? { closed: true } : {}),
});

const sortOldestFirst = (itemList) =>
  itemList.toSorted(
    (left, right) =>
      Date.parse(left.created_at) - Date.parse(right.created_at) || left.number - right.number,
  );

const listInProgressList = async ({ gh, config }, { includeClosed }) => {
  const labelList = [config.labels.inProgress];
  const closedList = includeClosed ? await gh.listIssues({ labelList, state: CLOSED_STATE }) : [];

  return [...sortOldestFirst(closedList), ...sortOldestFirst(await gh.listIssues({ labelList }))];
};

const findHeldItem = async (ctx, { agent, includeClosed }) => {
  const { gh, config, now } = ctx;
  const inProgressList = await listInProgressList(ctx, { includeClosed });

  for (const item of inProgressList) {
    const commentList = await gh.listComments(item.number);
    const { holder, staleList } = getClaimState({ commentList, config, now: now() });
    const ownClaim = holder ?? staleList.at(LAST_INDEX) ?? null;

    if (ownClaim?.agent === agent) {
      const lastStatus = getLastStatus({ commentList, config });

      return {
        ...summarizeItem(item),
        held: true,
        claimCommentId: ownClaim.id,
        heartbeatOverdue: holder === null,
        phase: lastStatus?.phase ?? null,
        round: lastStatus?.round ?? null,
        attempt: lastStatus?.attempt ?? null,
        statusCommentId: lastStatus?.commentId ?? null,
        danglingClaim: lastStatus === null,
      };
    }
  }

  return null;
};

const readPullReviewState = async (ctx, { item, commentList, role, queue }) => {
  const { gh, config } = ctx;
  const pull = await gh.getPull(item.number);
  const latest = findLatestReview({ commentList, config, role });
  const requirements = queue.reviewsStoryItems ? await readPullRequirements(ctx, { pull }) : null;

  return {
    pull,
    headSha: pull.head.sha,
    isForkHead: checkIsForkHead(pull),
    isReviewed:
      latest !== null &&
      checkIsCurrentVerdict({ marker: latest.marker, headSha: pull.head.sha, requirements }),
    requirements,
    previousReview: summarizeReview(latest),
  };
};

const skipItem = (item, reason) => ({ skipped: { number: item.number, reason } });

const findItemSkipReason = ({ item, queue, config }) => {
  if (!checkIsTrustedLogin(item.user?.login, config.humans)) {
    return SKIP_REASON.UNTRUSTED_AUTHOR;
  }

  if (item.draft === true) {
    return SKIP_REASON.DRAFT;
  }

  return !queue.reviewsNeedsHuman && checkHasLabelKey(item, config, 'needsHuman')
    ? SKIP_REASON.NEEDS_HUMAN
    : null;
};

const findLabelSkipReason = async (ctx, { item, queue }) => {
  const { number } = item;
  const labelKey = queue.humanOnlyLabelKey;

  if (
    checkHasLabelKey(item, ctx.config, 'needsInput') &&
    !(await checkIsInputAnswered(ctx, { number }))
  ) {
    return SKIP_REASON.NEEDS_INPUT;
  }

  return labelKey !== undefined && !(await checkIsLabelAppliedByHuman(ctx, { number, labelKey }))
    ? SKIP_REASON.NOT_HUMAN_LABELED
    : null;
};

const findClaimSkipReason = ({ item, agent, config, holder, staleClaim }) => {
  if (holder !== null && holder.agent !== agent) {
    return SKIP_REASON.CLAIMED;
  }

  return checkHasLabelKey(item, config, 'inProgress') && holder === null && staleClaim === null
    ? SKIP_REASON.ORPHAN_LABEL
    : null;
};

const findPullSkipReason = ({ pullState, queue }) => {
  if (pullState?.isForkHead) {
    return SKIP_REASON.FORK_HEAD;
  }

  if (queue.reviewsHeadSha && pullState?.isReviewed) {
    return SKIP_REASON.REVIEWED;
  }

  // No verdict is possible without requirements, so no model starts; the gate waits on the human.
  return pullState?.requirements?.hasCriteria === false ? SKIP_REASON.NO_CRITERIA : null;
};

const buildQueueItem = ({
  item,
  pullState,
  mergeability,
  hasNeedsInput,
  lastStatus,
  staleClaim,
}) => {
  const requirements = pullState?.requirements ?? null;

  return {
    ...summarizeItem(item),
    held: false,
    ...(pullState === null ? {} : { headSha: pullState.headSha }),
    ...(mergeability === MERGEABILITY.UNKNOWN ? { mergeability } : {}),
    ...(requirements === null
      ? {}
      : { story: requirements.story, requirementVersion: requirements.version }),
    ...(pullState?.previousReview ? { previousReview: pullState.previousReview } : {}),
    ...(hasNeedsInput ? { inputAnswered: true } : {}),
    ...(lastStatus === null ? {} : { resume: buildResume(lastStatus) }),
    ...(staleClaim === null
      ? {}
      : { takeover: { staleClaimCommentId: staleClaim.id, staleAgent: staleClaim.agent } }),
  };
};

const evaluateFreeCandidate = async (ctx, { item, role, queue, commentList, staleClaim }) => {
  const { config } = ctx;
  const pullState =
    queue.type === ITEM_TYPE.PULL
      ? await readPullReviewState(ctx, { item, commentList, role, queue })
      : null;
  const skipReason = findPullSkipReason({ pullState, queue });

  if (skipReason !== null) {
    return skipItem(item, skipReason);
  }

  const mergeability =
    pullState === null
      ? null
      : getMergeability(await rereadUntilMergeabilityKnown(ctx, { pull: pullState.pull }));

  // The head has to change, so a verdict for it would be lost.
  if (mergeability === MERGEABILITY.CONFLICTING) {
    return skipItem(item, SKIP_REASON.MERGE_CONFLICT);
  }

  return {
    item: buildQueueItem({
      item,
      pullState,
      mergeability,
      hasNeedsInput: checkHasLabelKey(item, config, 'needsInput'),
      lastStatus: queue.type === ITEM_TYPE.ISSUE ? getLastStatus({ commentList, config }) : null,
      staleClaim,
    }),
  };
};

const evaluateCandidate = async (ctx, { item, role, agent, queue }) => {
  const { gh, config, now } = ctx;
  const itemSkipReason =
    findItemSkipReason({ item, queue, config }) ??
    (await findLabelSkipReason(ctx, { item, queue }));

  if (itemSkipReason !== null) {
    return skipItem(item, itemSkipReason);
  }

  const commentList = await gh.listComments(item.number);
  const { holder, staleList } = getClaimState({ commentList, config, now: now() });
  const staleClaim = staleList.at(LAST_INDEX) ?? null;
  const claimSkipReason = findClaimSkipReason({ item, agent, config, holder, staleClaim });

  return claimSkipReason === null
    ? evaluateFreeCandidate(ctx, { item, role, queue, commentList, staleClaim })
    : skipItem(item, claimSkipReason);
};

const findNextItem = async (ctx, { role, agent, queue, pinnedItem }) => {
  const candidateList = await listCandidateList(ctx, queue);
  const skippedList = [];

  for (const item of candidateList.filter(
    ({ number }) => pinnedItem === null || number === pinnedItem,
  )) {
    const evaluation = await evaluateCandidate(ctx, { item, role, agent, queue });

    if (evaluation.item !== undefined) {
      return { nextItem: evaluation.item, skippedList };
    }

    skippedList.push(evaluation.skipped);
  }

  return { nextItem: null, skippedList };
};

const listCandidateList = async ({ gh, config }, queue) => {
  const itemList = await gh.listIssues({
    labelList: queue.labelKeyList.map((labelKey) => config.labels[labelKey]),
  });

  return sortOldestFirst(
    itemList.filter(
      (item) =>
        getItemType(item) === queue.type &&
        (queue.anyLabelKeyList === undefined ||
          queue.anyLabelKeyList.some((labelKey) => checkHasLabelKey(item, config, labelKey))) &&
        (queue.excludedLabelKeyList ?? []).every(
          (labelKey) => !checkHasLabelKey(item, config, labelKey),
        ),
    ),
  );
};

export const checkIsDecidedConcept = (item, config) =>
  DECIDED_CONCEPT_LABEL_KEY_LIST.some((labelKey) => checkHasLabelKey(item, config, labelKey));

export const getBackpressure = async ({ gh, config }, { limitKey, labelKeyList }) => {
  const numberSet = new Set();

  for (const labelKey of labelKeyList) {
    const itemList = await gh.listIssues({ labelList: [config.labels[labelKey]] });

    for (const item of itemList.filter(
      (candidate) =>
        candidate.pull_request === undefined && !checkIsDecidedConcept(candidate, config),
    )) {
      numberSet.add(item.number);
    }
  }

  const limit = config.backpressure[limitKey];

  return { openCount: numberSet.size, limit, mustWait: numberSet.size >= limit };
};

/*
 * T-131: `pinnedItem` is the item the runner started the tick for. Without it the role would read
 * the queue a second time and could work on another item than the one its cost is logged under.
 */
export const getQueue = async (ctx, { role, agent, pinnedItem = null }) => {
  const queue = ROLE_QUEUE_MAP[role];

  if (queue === undefined || ctx.config.roles[role] === undefined) {
    throw createUsageError(
      `"${role}" has no queue; use one of ${Object.keys(ROLE_QUEUE_MAP).join(', ')}`,
    );
  }

  if (queue.backpressure !== undefined) {
    return {
      ok: true,
      role,
      agent,
      item: null,
      backpressure: await getBackpressure(ctx, queue.backpressure),
    };
  }

  const unblock = queue.unblockFirst ? await unblockStories(ctx) : null;
  const heldItem = await findHeldItem(ctx, {
    agent,
    includeClosed: queue.holdsClosedItems === true,
  });
  const { nextItem, skippedList } =
    heldItem === null
      ? await findNextItem(ctx, { role, agent, queue, pinnedItem })
      : { nextItem: null, skippedList: [] };

  return {
    ok: true,
    role,
    agent,
    ...(pinnedItem === null ? {} : { pinnedItem }),
    item: heldItem ?? nextItem,
    skippedList,
    ...(unblock === null ? {} : { unblockedList: unblock.unblockedList }),
  };
};

const assertAgentOfRole = ({ agent, role, config }) => {
  if (config.roles[role] === undefined) {
    return;
  }

  const parsedAgent = assertAgentId(agent, config);

  if (parsedAgent.role !== role) {
    throw createUsageError(`agent "${agent}" does not belong to role "${role}"`);
  }
};

export const main = async (argList, createCtx = createContext) => {
  const { values, positionals } = parseArgs({
    args: argList,
    allowPositionals: true,
    options: {
      agent: { type: 'string' },
      'dry-run': { type: 'boolean', default: false },
    },
  });
  const [role] = positionals;

  if (role === undefined) {
    throw createUsageError(
      `usage: queue.mjs <role> [--agent <role>-<n>] [--dry-run]; roles: ${Object.keys(ROLE_QUEUE_MAP).join(', ')}`,
    );
  }

  const ctx = createCtx({ dryRun: values['dry-run'] });
  const agent = values.agent ?? `${role}-1`;

  assertAgentOfRole({ agent, role, config: ctx.config });

  const pinnedItem =
    ctx.pinnedItem === undefined ? null : parseItemNumber(ctx.pinnedItem, PINNED_ITEM_ENV_NAME);

  return { output: withDryRunReport(ctx, await getQueue(ctx, { role, agent, pinnedItem })) };
};

if (import.meta.main) {
  await runCli(main);
}
