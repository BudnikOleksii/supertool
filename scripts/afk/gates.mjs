import { parseArgs } from 'node:util';

import { EMPTY_LENGTH, ROOT_MANIFEST } from '../ops/changed-areas.mjs';
import { readCiScriptChange } from './ci-scripts.mjs';
import { createUsageError, EXIT_CODE, parseItemNumber, runCli } from './cli.mjs';
import { NO_MUST_FIX } from './constants.mjs';
import { createContext, withDryRunReport } from './context.mjs';
import {
  checkHasLabelKey,
  findLastLabelEvent,
  moveLabel,
  NO_LABEL,
  syncApproved,
  TRANSITION_VIA,
} from './labels.mjs';
import { checkIsMainFresh, MAIN_FRESHNESS_REASON, readMainFreshness } from './main-freshness.mjs';
import { checkIsTrustedLogin, findLatestMarkerComment, parseMarker } from './markers.mjs';
import { getMergeability, MERGEABILITY, rereadUntilMergeabilityKnown } from './mergeability.mjs';
import {
  checkIsCurrentVerdict,
  readPullRequirements,
  readPullStory,
  REQUIREMENT_REASON,
} from './requirements.mjs';
import { WAIT_HUMAN } from './story-review.mjs';

export const GATE_STATUS = {
  PASS: 'pass',
  PENDING: 'pending',
  FAIL: 'fail',
};

export const WAITING_ON = {
  CI: 'ci',
  REVIEWER: 'reviewer',
  HUMAN: 'human',
  AUTHOR: 'author',
  GITHUB: 'github',
  MAIN: 'main',
};

export const MERGEABLE_GATE = 'mergeable';
const BLOCKING_LABELS_GATE = 'blocking-labels';

export const MERGEABLE_REASON = {
  CONFLICT: 'merge-conflict',
  UNKNOWN: 'mergeability-not-computed',
};

export const LABEL_CARRIER = {
  PULL: 'pull-request',
  STORY: 'story',
};

export const BLOCKING_LABELS_REASON = {
  STORY_NOT_FOUND: 'story-not-found',
};

export const HUMAN_THREAD_STATE = {
  OPEN: 'open',
  PUSHED_AFTER: 'pushed-after',
};

export const PULL_TYPE = {
  CODE: 'code',
  PRD: 'prd',
};

export const REVIEWER_ROLE_BY_TYPE = {
  [PULL_TYPE.CODE]: 'code-reviewer',
  [PULL_TYPE.PRD]: 'prd-reviewer',
};

export const VERDICT_REASON = {
  NO_VERDICT: 'no-verdict',
  OTHER_SHA: 'verdict-for-another-sha',
  OTHER_REQUIREMENTS: 'verdict-for-other-requirements',
  WAITS_ON_OWNER: 'deviation-waits-on-owner',
};

const REVIEW_KIND = 'review';
const PASS_VERDICT = 'pass';
const OPEN_STATE = 'open';
const COMPLETED_STATUS = 'completed';
const GREEN_CONCLUSION_SET = new Set(['success', 'skipped', 'neutral']);
const SUCCESS_STATE = 'success';
const PENDING_STATE = 'pending';
const GLOB_SPECIAL_CHARACTER_PATTERN = /[.+?^${}()|[\]\\]/g;
const ANY_DIRECTORY_TOKEN = '\u0000';
const ANY_PATH_TOKEN = '\u0001';

const EXIT_CODE_BY_RESULT = {
  [GATE_STATUS.PASS]: EXIT_CODE.OK,
  [GATE_STATUS.PENDING]: EXIT_CODE.PENDING,
  [GATE_STATUS.FAIL]: EXIT_CODE.REFUSED,
};

export const convertGlobToRegExp = (glob) => {
  const pattern = glob
    .replace(GLOB_SPECIAL_CHARACTER_PATTERN, String.raw`\$&`)
    .replaceAll('**/', ANY_DIRECTORY_TOKEN)
    .replaceAll('**', ANY_PATH_TOKEN)
    .replaceAll('*', '[^/]*')
    .replaceAll(ANY_DIRECTORY_TOKEN, '(?:.*/)?')
    .replaceAll(ANY_PATH_TOKEN, '.*');

  return new RegExp(`^${pattern}$`);
};

export const listRiskyFileList = (fileNameList, riskyPathList) => {
  const riskyPatternList = riskyPathList.map(convertGlobToRegExp);

  return fileNameList.filter((fileName) =>
    riskyPatternList.some((pattern) => pattern.test(fileName)),
  );
};

const convertCheckRunToState = (checkRun) => {
  if (checkRun.status !== COMPLETED_STATUS) {
    return GATE_STATUS.PENDING;
  }

  return GREEN_CONCLUSION_SET.has(checkRun.conclusion) ? GATE_STATUS.PASS : GATE_STATUS.FAIL;
};

const convertCommitStatusToState = (commitStatus) => {
  if (commitStatus.state === SUCCESS_STATE) {
    return GATE_STATUS.PASS;
  }

  return commitStatus.state === PENDING_STATE ? GATE_STATUS.PENDING : GATE_STATUS.FAIL;
};

const mergeStatusList = (statusList) => {
  if (statusList.includes(GATE_STATUS.FAIL)) {
    return GATE_STATUS.FAIL;
  }

  return statusList.includes(GATE_STATUS.PENDING) ? GATE_STATUS.PENDING : GATE_STATUS.PASS;
};

export const evaluateCiGate = ({ requiredCheckList, checkRunList, commitStatusList }) => {
  const stateByName = new Map([
    ...commitStatusList.map((commitStatus) => [
      commitStatus.context,
      convertCommitStatusToState(commitStatus),
    ]),
    ...checkRunList.map((checkRun) => [checkRun.name, convertCheckRunToState(checkRun)]),
  ]);
  const hasRequiredList = requiredCheckList.length > EMPTY_LENGTH;
  const nameList = hasRequiredList ? requiredCheckList : checkRunList.map(({ name }) => name);
  const checkList = [...new Set(nameList)].map((name) => ({
    name,
    status: stateByName.get(name) ?? GATE_STATUS.PENDING,
  }));
  const status =
    checkList.length === EMPTY_LENGTH
      ? GATE_STATUS.PENDING
      : mergeStatusList(checkList.map((check) => check.status));

  return {
    gate: 'ci',
    status,
    ...(status === GATE_STATUS.PASS ? {} : { waitingOn: WAITING_ON.CI }),
    detail: {
      source: hasRequiredList ? 'required-checks' : 'all-check-runs',
      notGreenList: checkList.filter((check) => check.status !== GATE_STATUS.PASS),
      checkCount: checkList.length,
    },
  };
};

const createPendingVerdictGateList = ({ waitingOn, detail }) =>
  ['verdict', 'mustfix'].map((gate) => ({
    gate,
    status: GATE_STATUS.PENDING,
    waitingOn,
    detail,
  }));

const getStaleReason = ({ latest, headSha }) => {
  if (latest === null) {
    return VERDICT_REASON.NO_VERDICT;
  }

  return latest.marker.sha === headSha
    ? VERDICT_REASON.OTHER_REQUIREMENTS
    : VERDICT_REASON.OTHER_SHA;
};

const buildVerdictGateList = ({ latest, reviewerRole }) => {
  const mustFixCount = Number(latest.marker.mustfix);
  const detail = {
    reviewerRole,
    commentId: latest.comment.id,
    verdict: latest.marker.verdict ?? null,
    mustfix: latest.marker.mustfix ?? null,
  };

  if (latest.marker.wait === WAIT_HUMAN) {
    return createPendingVerdictGateList({
      waitingOn: WAITING_ON.HUMAN,
      detail: { ...detail, reason: VERDICT_REASON.WAITS_ON_OWNER },
    });
  }

  const isPassVerdict = latest.marker.verdict === PASS_VERDICT;
  const hasNoMustFix = Number.isInteger(mustFixCount) && mustFixCount === NO_MUST_FIX;

  return [
    {
      gate: 'verdict',
      status: isPassVerdict ? GATE_STATUS.PASS : GATE_STATUS.FAIL,
      ...(isPassVerdict ? {} : { waitingOn: WAITING_ON.AUTHOR }),
      detail,
    },
    {
      gate: 'mustfix',
      status: hasNoMustFix ? GATE_STATUS.PASS : GATE_STATUS.FAIL,
      ...(hasNoMustFix ? {} : { waitingOn: WAITING_ON.AUTHOR }),
      detail,
    },
  ];
};

export const evaluateVerdictGates = ({
  commentList,
  config,
  headSha,
  reviewerRole,
  requirements = null,
}) => {
  if (requirements?.hasCriteria === false) {
    return createPendingVerdictGateList({
      waitingOn: WAITING_ON.HUMAN,
      detail: {
        reviewerRole,
        story: requirements.story,
        reason: REQUIREMENT_REASON.NO_CRITERIA,
      },
    });
  }

  const latest = findLatestMarkerComment(
    commentList,
    config.humans,
    (marker) => marker.kind === REVIEW_KIND && marker.role === reviewerRole,
  );

  if (latest === null || !checkIsCurrentVerdict({ marker: latest.marker, headSha, requirements })) {
    return createPendingVerdictGateList({
      waitingOn: WAITING_ON.REVIEWER,
      detail: {
        reviewerRole,
        reviewedSha: latest?.marker.sha ?? null,
        reason: getStaleReason({ latest, headSha }),
      },
    });
  }

  return buildVerdictGateList({ latest, reviewerRole });
};

/*
 * An agent replies from the human's account, so the login alone does not make a comment human:
 * the reply carries the `afk:` marker (T-96).
 */
const checkIsHumanThreadComment = (comment, config) =>
  checkIsTrustedLogin(comment?.login, config.humans) && parseMarker(comment.body) === null;

export const listHumanThreadList = ({ threadList, config }) =>
  threadList.filter(
    ({ isResolved, commentList: [firstComment] }) =>
      !isResolved && checkIsHumanThreadComment(firstComment, config),
  );

const summarizeHumanThread = ({ thread, config, headPushedAt }) => {
  const [firstComment] = thread.commentList;
  const lastHumanComment = thread.commentList.findLast((comment) =>
    checkIsHumanThreadComment(comment, config),
  );
  const isPushedAfter =
    headPushedAt !== null && Date.parse(headPushedAt) > Date.parse(lastHumanComment.createdAt);

  return {
    id: thread.id,
    url: firstComment.url,
    path: thread.path,
    line: thread.line,
    outdated: thread.isOutdated,
    body: firstComment.body,
    lastHumanCommentAt: lastHumanComment.createdAt,
    state: isPushedAfter ? HUMAN_THREAD_STATE.PUSHED_AFTER : HUMAN_THREAD_STATE.OPEN,
  };
};

export const evaluateHumanThreadGate = ({ humanThreadList, config, headPushedAt }) => {
  const threadList = humanThreadList.map((thread) =>
    summarizeHumanThread({ thread, config, headPushedAt }),
  );
  const openCount = threadList.filter((thread) => thread.state === HUMAN_THREAD_STATE.OPEN).length;
  const detail = { headPushedAt, openCount, threadList };

  if (threadList.length === EMPTY_LENGTH) {
    return { gate: 'human-threads', status: GATE_STATUS.PASS, detail };
  }

  return openCount > EMPTY_LENGTH
    ? { gate: 'human-threads', status: GATE_STATUS.FAIL, waitingOn: WAITING_ON.AUTHOR, detail }
    : { gate: 'human-threads', status: GATE_STATUS.PENDING, waitingOn: WAITING_ON.HUMAN, detail };
};

const MAIN_TESTED_GATE = 'main-tested';

// Before CI is green there is nothing to compare: a run that ends now says which `main` it knew.
const readMainTestedGate = async (ctx, { pull, ciGate }) => {
  if (ciGate.status !== GATE_STATUS.PASS) {
    return { gate: MAIN_TESTED_GATE, status: GATE_STATUS.PASS, detail: { testedAt: null } };
  }

  const freshness = await readMainFreshness(ctx, { pull });

  // While CI runs again on the same head, the aggregate check still shows the green of the old run.
  if (freshness.isRunning) {
    return {
      gate: MAIN_TESTED_GATE,
      status: GATE_STATUS.PENDING,
      waitingOn: WAITING_ON.CI,
      detail: { ...freshness, reason: MAIN_FRESHNESS_REASON.RUNNING },
    };
  }

  return checkIsMainFresh(freshness)
    ? { gate: MAIN_TESTED_GATE, status: GATE_STATUS.PASS, detail: freshness }
    : {
        gate: MAIN_TESTED_GATE,
        status: GATE_STATUS.PENDING,
        waitingOn: WAITING_ON.MAIN,
        detail: { ...freshness, reason: MAIN_FRESHNESS_REASON.MOVED },
      };
};

const readHumanThreadGate = async ({ gh, config }, { pull }) => {
  const humanThreadList = listHumanThreadList({
    threadList: await gh.listReviewThreads(pull.number),
    config,
  });
  const headPushedAt =
    humanThreadList.length === EMPTY_LENGTH ? null : await gh.getHeadPushedAt(pull);

  return evaluateHumanThreadGate({ humanThreadList, config, headPushedAt });
};

const evaluateOpenGate = (pull) => {
  if (pull.state !== OPEN_STATE) {
    return { gate: 'open', status: GATE_STATUS.FAIL, detail: { state: pull.state } };
  }

  if (pull.draft === true) {
    return {
      gate: 'open',
      status: GATE_STATUS.PENDING,
      waitingOn: WAITING_ON.AUTHOR,
      detail: { state: 'draft' },
    };
  }

  return { gate: 'open', status: GATE_STATUS.PASS, detail: { state: pull.state } };
};

export const checkIsForkHead = (pull) => pull.head.repo?.full_name !== pull.base.repo?.full_name;

const evaluateAuthorGate = (pull, config) => {
  const isHumanAuthor = checkIsTrustedLogin(pull.user?.login, config.humans);
  const isForkHead = checkIsForkHead(pull);
  const isTrusted = isHumanAuthor && !isForkHead;

  return {
    gate: 'author',
    status: isTrusted ? GATE_STATUS.PASS : GATE_STATUS.FAIL,
    ...(isTrusted ? {} : { waitingOn: WAITING_ON.HUMAN }),
    detail: { login: pull.user?.login ?? null, humanAuthor: isHumanAuthor, forkHead: isForkHead },
  };
};

const evaluateMergeableGate = (pull) => {
  const mergeability = getMergeability(pull);
  const detail = {
    mergeability,
    mergeableState: pull.mergeable_state ?? null,
    baseRef: pull.base.ref,
  };

  if (mergeability === MERGEABILITY.MERGEABLE) {
    return { gate: MERGEABLE_GATE, status: GATE_STATUS.PASS, detail };
  }

  return mergeability === MERGEABILITY.CONFLICTING
    ? {
        gate: MERGEABLE_GATE,
        status: GATE_STATUS.FAIL,
        waitingOn: WAITING_ON.AUTHOR,
        detail: { ...detail, reason: MERGEABLE_REASON.CONFLICT },
      }
    : {
        gate: MERGEABLE_GATE,
        status: GATE_STATUS.PENDING,
        waitingOn: WAITING_ON.GITHUB,
        detail: { ...detail, reason: MERGEABLE_REASON.UNKNOWN },
      };
};

const evaluateApprovedGate = ({ isRequired, approval }) => {
  if (!isRequired) {
    return { gate: 'approved', status: GATE_STATUS.PASS, required: false, detail: approval };
  }

  return {
    gate: 'approved',
    status: approval.valid ? GATE_STATUS.PASS : GATE_STATUS.PENDING,
    required: true,
    ...(approval.valid ? {} : { waitingOn: WAITING_ON.HUMAN }),
    detail: approval,
  };
};

const syncNeedsHuman = async (ctx, { pull, eventList, isRisky, approval }) => {
  const hasNeedsHuman = checkHasLabelKey(pull, ctx.config, 'needsHuman');

  if (isRisky && !approval.valid && !hasNeedsHuman) {
    await moveLabel(ctx, {
      number: pull.number,
      from: NO_LABEL,
      to: 'needsHuman',
      via: TRANSITION_VIA.GATES,
    });

    return { hasNeedsHuman: true, action: 'added-needs-human' };
  }

  const needsHumanEvent = findLastLabelEvent(eventList, ctx.config.labels.needsHuman);
  const isClearedByApproval =
    hasNeedsHuman &&
    approval.valid &&
    needsHumanEvent !== null &&
    Date.parse(approval.labeledAt) > Date.parse(needsHumanEvent.created_at);

  if (isClearedByApproval) {
    await moveLabel(ctx, {
      number: pull.number,
      from: 'needsHuman',
      to: NO_LABEL,
      via: TRANSITION_VIA.GATES,
    });

    return { hasNeedsHuman: false, action: 'removed-needs-human' };
  }

  return { hasNeedsHuman, action: null };
};

const listCarriedLabelList = ({ on, item, config, hasNeedsHuman }) =>
  [
    ...(hasNeedsHuman ? [config.labels.needsHuman] : []),
    ...(checkHasLabelKey(item, config, 'needsInput') ? [config.labels.needsInput] : []),
  ].map((label) => ({ on, number: item.number, label }));

const evaluateBlockingLabelGate = ({ pull, story, config, hasNeedsHuman }) => {
  const isStoryMissing = story?.issue === null;
  const carrierList = [
    ...listCarriedLabelList({ on: LABEL_CARRIER.PULL, item: pull, config, hasNeedsHuman }),
    ...(story === null || isStoryMissing
      ? []
      : listCarriedLabelList({
          on: LABEL_CARRIER.STORY,
          item: story.issue,
          config,
          hasNeedsHuman: checkHasLabelKey(story.issue, config, 'needsHuman'),
        })),
  ];
  const isClear = carrierList.length === EMPTY_LENGTH && !isStoryMissing;

  return {
    gate: BLOCKING_LABELS_GATE,
    status: isClear ? GATE_STATUS.PASS : GATE_STATUS.PENDING,
    ...(isClear ? {} : { waitingOn: WAITING_ON.HUMAN }),
    detail: {
      blockingLabelList: [...new Set(carrierList.map(({ label }) => label))],
      carrierList,
      ...(isStoryMissing
        ? { reason: BLOCKING_LABELS_REASON.STORY_NOT_FOUND, story: story.number }
        : {}),
    },
  };
};

export const listStoryHoldLabelList = ({ gateList }) =>
  gateList
    .find(({ gate }) => gate === BLOCKING_LABELS_GATE)
    .detail.carrierList.filter(({ on }) => on === LABEL_CARRIER.STORY)
    .map(({ label }) => label);

const readRisk = async (ctx, { pull }) => {
  const fileList = await ctx.gh.listPullFiles(pull.number);
  const fileNameList = fileList
    .flatMap((file) => [file.filename, file.previous_filename])
    .filter(Boolean);
  const ciScriptChange = await readCiScriptChange(ctx, { pull, fileNameList });
  const riskyFileList = [
    ...listRiskyFileList(fileNameList, ctx.config.riskyPaths),
    ...(ciScriptChange.isRisky ? [ROOT_MANIFEST] : []),
  ];

  return {
    isRisky: riskyFileList.length > EMPTY_LENGTH,
    riskyFileList,
    changedCiScriptList: ciScriptChange.changedScriptList,
  };
};

const readGateList = async (ctx, { pull, type, isRisky, approval, hasNeedsHuman }) => {
  const { gh, config } = ctx;
  const headSha = pull.head.sha;
  const ciGate = evaluateCiGate({
    requiredCheckList: await gh.getRequiredCheckList(pull.base.ref),
    checkRunList: await gh.listCheckRuns(headSha),
    commitStatusList: await gh.listStatuses(headSha),
  });

  return [
    evaluateOpenGate(pull),
    evaluateAuthorGate(pull, config),
    evaluateMergeableGate(pull),
    ciGate,
    await readMainTestedGate(ctx, { pull, ciGate }),
    ...evaluateVerdictGates({
      commentList: await gh.listComments(pull.number),
      config,
      headSha,
      reviewerRole: REVIEWER_ROLE_BY_TYPE[type],
      requirements: type === PULL_TYPE.CODE ? await readPullRequirements(ctx, { pull }) : null,
    }),
    await readHumanThreadGate(ctx, { pull }),
    evaluateApprovedGate({ isRequired: type === PULL_TYPE.PRD || isRisky, approval }),
    evaluateBlockingLabelGate({
      pull,
      story: await readPullStory(ctx, { pull }),
      config,
      hasNeedsHuman,
    }),
  ];
};

export const evaluateGates = async (ctx, { number }) => {
  const { gh, config } = ctx;
  const pull = await rereadUntilMergeabilityKnown(ctx, { pull: await gh.getPull(number) });
  const type = checkHasLabelKey(pull, config, 'prd') ? PULL_TYPE.PRD : PULL_TYPE.CODE;
  const eventList = await gh.listEvents(number);
  const { isRisky, riskyFileList, changedCiScriptList } = await readRisk(ctx, { pull });
  const approvalSync = await syncApproved(ctx, { number, pull, eventList });
  const { approval } = approvalSync;
  const needsHumanSync = await syncNeedsHuman(ctx, { pull, eventList, isRisky, approval });
  const gateList = await readGateList(ctx, {
    pull,
    type,
    isRisky,
    approval,
    hasNeedsHuman: needsHumanSync.hasNeedsHuman,
  });

  return {
    ok: true,
    pr: number,
    type,
    headSha: pull.head.sha,
    risky: isRisky,
    riskyFileList,
    changedCiScriptList,
    result: mergeStatusList(gateList.map((gate) => gate.status)),
    waitingOnList: [...new Set(gateList.map((gate) => gate.waitingOn).filter(Boolean))],
    gateList,
    actionList: [
      ...(approvalSync.removed ? ['removed-stale-approved'] : []),
      ...(needsHumanSync.action === null ? [] : [needsHumanSync.action]),
    ],
  };
};

/*
 * The sanctioned read path to review threads (T-93): GraphQL is a POST, which the bash guard
 * denies to roles that may call `gh api` with GET only. Reads only; syncs no label.
 */
export const listThreadReport = async ({ gh, config }, { number }) => {
  const threadList = await gh.listReviewThreads(number);

  return {
    ok: true,
    pr: number,
    threadList: threadList.map((thread) => ({
      id: thread.id,
      path: thread.path,
      line: thread.line,
      resolved: thread.isResolved,
      outdated: thread.isOutdated,
      commentList: thread.commentList.map((comment) => ({
        ...comment,
        human: checkIsHumanThreadComment(comment, config),
      })),
    })),
  };
};

/*
 * Read-only by default (T-95): only `--sync` writes the labels. The runner calls `evaluateGates`
 * with its own context, so its sync does not pass through here.
 */
export const main = async (argList, createCtx = createContext) => {
  const { values, positionals } = parseArgs({
    args: argList,
    allowPositionals: true,
    options: {
      'dry-run': { type: 'boolean', default: false },
      sync: { type: 'boolean', default: false },
      threads: { type: 'boolean', default: false },
    },
  });
  const [target] = positionals;

  if (target === undefined || (values.sync && (values['dry-run'] || values.threads))) {
    throw createUsageError('usage: gates.mjs <pr> [--sync | --dry-run | --threads]');
  }

  const ctx = createCtx({ dryRun: !values.sync });

  if (values.threads) {
    return { output: await listThreadReport(ctx, { number: parseItemNumber(target, 'pr') }) };
  }

  const result = await evaluateGates(ctx, { number: parseItemNumber(target, 'pr') });
  // `actionList` names what was done; a read-only run did nothing and lists its plan in
  // `plannedCallList`.
  const report = values.sync ? result : { ...result, actionList: [] };

  return { output: withDryRunReport(ctx, report), exitCode: EXIT_CODE_BY_RESULT[result.result] };
};

if (import.meta.main) {
  await runCli(main);
}
