import { parseArgs } from 'node:util';

import { getClaimState, getLastStatus } from './claim.mjs';
import { createUsageError, runCli } from './cli.mjs';
import { createContext, withDryRunReport } from './context.mjs';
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
    labelKeyList: ['approvedConcept'],
    humanOnlyLabelKey: 'approvedConcept',
  },
  'team-lead': {
    type: ITEM_TYPE.ISSUE,
    labelKeyList: ['story', 'ready'],
    unblockFirst: true,
    holdsClosedItems: true,
  },
  'bug-fixer': { type: ITEM_TYPE.ISSUE, labelKeyList: ['bug'], holdsClosedItems: true },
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

const CLOSED_STATE = 'closed';
const GATE_PHASE = 'gate';
const GATE_FIRST_PHASE_LIST = ['fix', GATE_PHASE, 'merge'];

export const buildResume = (lastStatus) => {
  const isGateFirst = GATE_FIRST_PHASE_LIST.includes(lastStatus.phase);

  return {
    phase: isGateFirst ? GATE_PHASE : lastStatus.phase,
    ...(isGateFirst && lastStatus.phase !== GATE_PHASE ? { lastPhase: lastStatus.phase } : {}),
    statusCommentId: lastStatus.commentId,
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
    const ownClaim = holder ?? staleList.at(-1) ?? null;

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

const evaluateCandidate = async (ctx, { item, role, agent, queue }) => {
  const { gh, config, now } = ctx;
  const skip = (reason) => ({ skipped: { number: item.number, reason } });

  if (!checkIsTrustedLogin(item.user?.login, config.humans)) {
    return skip(SKIP_REASON.UNTRUSTED_AUTHOR);
  }

  if (item.draft === true) {
    return skip(SKIP_REASON.DRAFT);
  }

  if (!queue.reviewsNeedsHuman && checkHasLabelKey(item, config, 'needsHuman')) {
    return skip(SKIP_REASON.NEEDS_HUMAN);
  }

  const hasNeedsInput = checkHasLabelKey(item, config, 'needsInput');

  if (hasNeedsInput && !(await checkIsInputAnswered(ctx, { number: item.number }))) {
    return skip(SKIP_REASON.NEEDS_INPUT);
  }

  if (
    queue.humanOnlyLabelKey !== undefined &&
    !(await checkIsLabelAppliedByHuman(ctx, {
      number: item.number,
      labelKey: queue.humanOnlyLabelKey,
    }))
  ) {
    return skip(SKIP_REASON.NOT_HUMAN_LABELED);
  }

  const commentList = await gh.listComments(item.number);
  const claimState = getClaimState({ commentList, config, now: now() });

  if (claimState.holder !== null && claimState.holder.agent !== agent) {
    return skip(SKIP_REASON.CLAIMED);
  }

  const staleClaim = claimState.staleList.at(-1) ?? null;

  if (
    checkHasLabelKey(item, config, 'inProgress') &&
    claimState.holder === null &&
    staleClaim === null
  ) {
    return skip(SKIP_REASON.ORPHAN_LABEL);
  }

  const pullState =
    queue.type === ITEM_TYPE.PULL
      ? await readPullReviewState(ctx, { item, commentList, role, queue })
      : null;

  if (pullState?.isForkHead) {
    return skip(SKIP_REASON.FORK_HEAD);
  }

  if (queue.reviewsHeadSha && pullState?.isReviewed) {
    return skip(SKIP_REASON.REVIEWED);
  }

  const requirements = pullState?.requirements ?? null;

  // No verdict is possible without requirements, so no model starts; the gate waits on the human.
  if (requirements?.hasCriteria === false) {
    return skip(SKIP_REASON.NO_CRITERIA);
  }

  const mergeability =
    pullState === null
      ? null
      : getMergeability(await rereadUntilMergeabilityKnown(ctx, { pull: pullState.pull }));

  // The head has to change, so a verdict for it would be lost.
  if (mergeability === MERGEABILITY.CONFLICTING) {
    return skip(SKIP_REASON.MERGE_CONFLICT);
  }

  const lastStatus = queue.type === ITEM_TYPE.ISSUE ? getLastStatus({ commentList, config }) : null;

  return {
    item: {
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
    },
  };
};

const listCandidateList = async ({ gh, config }, queue) => {
  const itemList = await gh.listIssues({
    labelList: queue.labelKeyList.map((labelKey) => config.labels[labelKey]),
  });

  return sortOldestFirst(
    itemList.filter(
      (item) =>
        getItemType(item) === queue.type &&
        (queue.excludedLabelKeyList ?? []).every(
          (labelKey) => !checkHasLabelKey(item, config, labelKey),
        ),
    ),
  );
};

const getBackpressure = async ({ gh, config }, { limitKey, labelKeyList }) => {
  const numberSet = new Set();

  for (const labelKey of labelKeyList) {
    const itemList = await gh.listIssues({ labelList: [config.labels[labelKey]] });

    for (const item of itemList.filter((candidate) => candidate.pull_request === undefined)) {
      numberSet.add(item.number);
    }
  }

  const limit = config.backpressure[limitKey];

  return { openCount: numberSet.size, limit, mustWait: numberSet.size >= limit };
};

export const getQueue = async (ctx, { role, agent }) => {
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
  const skippedList = [];
  let nextItem = null;

  if (heldItem === null) {
    for (const item of await listCandidateList(ctx, queue)) {
      const evaluation = await evaluateCandidate(ctx, { item, role, agent, queue });

      if (evaluation.item !== undefined) {
        nextItem = evaluation.item;
        break;
      }

      skippedList.push(evaluation.skipped);
    }
  }

  return {
    ok: true,
    role,
    agent,
    item: heldItem ?? nextItem,
    skippedList,
    ...(unblock === null ? {} : { unblockedList: unblock.unblockedList }),
  };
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

  if (ctx.config.roles[role] !== undefined) {
    const parsedAgent = assertAgentId(agent, ctx.config);

    if (parsedAgent.role !== role) {
      throw createUsageError(`agent "${agent}" does not belong to role "${role}"`);
    }
  }

  return { output: withDryRunReport(ctx, await getQueue(ctx, { role, agent })) };
};

if (import.meta.main) {
  await runCli(main);
}
