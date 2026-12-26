import { parseArgs } from 'node:util';

import { createRefusal, createUsageError, parseItemNumber, runCli } from './cli.mjs';
import { LAST_INDEX } from './constants.mjs';
import { createContext, withDryRunReport } from './context.mjs';
import { checkIsTrustedLogin, listHumanCommentList } from './markers.mjs';

export const NO_LABEL = 'none';
export const HUMAN_ONLY_LABEL_KEY_LIST = ['approved', 'approvedConcept'];

export const TRANSITION_VIA = {
  CLI: 'cli',
  CLAIM: 'claim',
  UNBLOCK: 'unblock',
  GATES: 'gates',
};

export const APPROVAL_REASON = {
  VALID: 'valid',
  ABSENT: 'absent',
  NO_LABEL_EVENT: 'no-label-event',
  UNTRUSTED_ACTOR: 'untrusted-actor',
  UNKNOWN_PUSH_TIME: 'unknown-push-time',
  STALE: 'stale',
};

const GUARD = {
  HUMAN_ANSWERED: 'human-answered',
  HUMAN_APPROVED: 'human-approved',
};

export const TRANSITION_LIST = [
  { from: NO_LABEL, to: 'idea' },
  { from: NO_LABEL, to: 'propose' },
  { from: 'propose', to: 'initialConcept' },
  { from: 'approvedConcept', to: 'inDiscovery' },
  { from: NO_LABEL, to: 'needsInput' },
  { from: 'needsInput', to: NO_LABEL, guard: GUARD.HUMAN_ANSWERED },
  { from: NO_LABEL, to: 'prd' },
  { from: NO_LABEL, to: 'story' },
  { from: NO_LABEL, to: 'ready', conflictKeyList: ['blocked'] },
  { from: NO_LABEL, to: 'blocked', conflictKeyList: ['ready'] },
  { from: 'blocked', to: 'ready', viaList: [TRANSITION_VIA.UNBLOCK] },
  { from: NO_LABEL, to: 'inProgress', viaList: [TRANSITION_VIA.CLAIM] },
  { from: 'inProgress', to: NO_LABEL, viaList: [TRANSITION_VIA.CLAIM] },
  { from: NO_LABEL, to: 'bug' },
  { from: NO_LABEL, to: 'needsHuman' },
  { from: 'needsHuman', to: NO_LABEL, guard: GUARD.HUMAN_APPROVED },
  { from: NO_LABEL, to: 'papercut' },
];

export const FROM_LABEL_MISSING_CODE = 'from-label-missing';

const LABELED_EVENT = 'labeled';

const checkHasLabel = (item, labelName) =>
  item.labels.some((label) => label.name.toLowerCase() === labelName.toLowerCase());

export const checkHasLabelKey = (item, config, labelKey) =>
  checkHasLabel(item, config.labels[labelKey]);

export const findLastLabelEvent = (eventList, labelName) =>
  eventList
    .filter(
      (event) =>
        event.event === LABELED_EVENT &&
        event.label?.name?.toLowerCase() === labelName.toLowerCase(),
    )
    .toSorted((left, right) => Date.parse(left.created_at) - Date.parse(right.created_at))
    .at(LAST_INDEX) ?? null;

export const checkIsLabelAppliedByHuman = async ({ gh, config }, { number, labelKey }) => {
  const labelEvent = findLastLabelEvent(await gh.listEvents(number), config.labels[labelKey]);

  return labelEvent !== null && checkIsTrustedLogin(labelEvent.actor?.login, config.humans);
};

export const checkIsInputAnswered = async ({ gh, config }, { number }) => {
  const labelEvent = findLastLabelEvent(await gh.listEvents(number), config.labels.needsInput);

  if (labelEvent === null) {
    return false;
  }

  const askedAt = Date.parse(labelEvent.created_at);

  return listHumanCommentList(await gh.listComments(number), config.humans).some(
    (comment) => Date.parse(comment.created_at) > askedAt,
  );
};

const evaluateApprovalTime = (approval, headPushedAt) => {
  if (headPushedAt === null) {
    return { ...approval, valid: false, reason: APPROVAL_REASON.UNKNOWN_PUSH_TIME };
  }

  if (Date.parse(approval.labeledAt) <= Date.parse(headPushedAt)) {
    return { ...approval, headPushedAt, valid: false, reason: APPROVAL_REASON.STALE };
  }

  return { ...approval, headPushedAt, valid: true, reason: APPROVAL_REASON.VALID };
};

export const getApprovalState = async ({ gh, config }, { pull, eventList }) => {
  if (!checkHasLabelKey(pull, config, 'approved')) {
    return { present: false, valid: false, reason: APPROVAL_REASON.ABSENT };
  }

  const labelEvent = findLastLabelEvent(
    eventList ?? (await gh.listEvents(pull.number)),
    config.labels.approved,
  );

  if (labelEvent === null) {
    return { present: true, valid: false, reason: APPROVAL_REASON.NO_LABEL_EVENT };
  }

  const approval = {
    present: true,
    actor: labelEvent.actor?.login ?? null,
    labeledAt: labelEvent.created_at,
    headSha: pull.head.sha,
  };

  if (!checkIsTrustedLogin(approval.actor, config.humans)) {
    return { ...approval, valid: false, reason: APPROVAL_REASON.UNTRUSTED_ACTOR };
  }

  return evaluateApprovalTime(approval, await gh.getHeadPushedAt(pull));
};

export const syncApproved = async (ctx, { number, pull, eventList }) => {
  const currentPull = pull ?? (await ctx.gh.getPull(number));
  const approval = await getApprovalState(ctx, { pull: currentPull, eventList });
  const removed = approval.reason === APPROVAL_REASON.STALE;

  if (removed) {
    await ctx.gh.removeLabel(number, ctx.config.labels.approved);
  }

  return { number, removed, approval };
};

const checkIsHumanApprovedAfterNeedsHuman = async (ctx, { number, item }) => {
  if (item.pull_request === undefined) {
    return false;
  }

  const pull = await ctx.gh.getPull(number);
  const eventList = await ctx.gh.listEvents(number);
  const approval = await getApprovalState(ctx, { pull, eventList });
  const needsHumanEvent = findLastLabelEvent(eventList, ctx.config.labels.needsHuman);

  return (
    approval.valid &&
    needsHumanEvent !== null &&
    Date.parse(approval.labeledAt) > Date.parse(needsHumanEvent.created_at)
  );
};

const GUARD_CHECK_MAP = {
  [GUARD.HUMAN_ANSWERED]: checkIsInputAnswered,
  [GUARD.HUMAN_APPROVED]: checkIsHumanApprovedAfterNeedsHuman,
};

const assertLabelKey = (labelKey, config) => {
  if (labelKey !== NO_LABEL && !Object.hasOwn(config.labels, labelKey)) {
    throw createUsageError(
      `"${labelKey}" is not a label key; use one of ${[NO_LABEL, ...Object.keys(config.labels)].join(', ')}`,
    );
  }
};

const findTransition = ({ from, to, via }) => {
  const transition = TRANSITION_LIST.find(
    (candidate) => candidate.from === from && candidate.to === to,
  );

  if (transition === undefined) {
    throw createRefusal(
      'transition-not-allowed',
      `${from} -> ${to} is not in the transition graph`,
    );
  }

  if (transition.viaList !== undefined && !transition.viaList.includes(via)) {
    throw createRefusal(
      'transition-not-allowed',
      `${from} -> ${to} is performed only through ${transition.viaList.join(' or ')}.mjs`,
    );
  }

  return transition;
};

const applyTransition = async ({ gh, config }, { number, from, to }) => {
  if (to !== NO_LABEL) {
    await gh.addLabels(number, [config.labels[to]]);
  }

  if (from === NO_LABEL) {
    return;
  }

  try {
    await gh.removeLabel(number, config.labels[from]);
  } catch (error) {
    if (to !== NO_LABEL) {
      await gh.removeLabel(number, config.labels[to]);
    }

    throw error;
  }
};

const assertMovableLabels = ({ from, to, config }) => {
  assertLabelKey(from, config);
  assertLabelKey(to, config);

  if (HUMAN_ONLY_LABEL_KEY_LIST.includes(to)) {
    throw createRefusal(
      'human-only-label',
      `"${config.labels[to]}" is set by a human only; scripts and agents never add it`,
    );
  }
};

const assertItemFitsTransition = ({ item, number, transition, config }) => {
  const { from, to, conflictKeyList = [] } = transition;

  if (from !== NO_LABEL && !checkHasLabelKey(item, config, from)) {
    throw createRefusal(
      FROM_LABEL_MISSING_CODE,
      `#${number} does not carry "${config.labels[from]}"`,
    );
  }

  const conflictKey = conflictKeyList.find((labelKey) => checkHasLabelKey(item, config, labelKey));

  if (conflictKey !== undefined) {
    throw createRefusal(
      'conflicting-label',
      `#${number} carries "${config.labels[conflictKey]}", which excludes "${config.labels[to]}"`,
    );
  }
};

const assertGuardPasses = async (ctx, { item, number, transition }) => {
  const { from, to, guard } = transition;
  const isPassed =
    guard === undefined || (await GUARD_CHECK_MAP[guard](ctx, { number, item })) === true;

  if (!isPassed) {
    throw createRefusal(
      'guard-failed',
      `${from} -> ${to} on #${number} needs the guard "${guard}"`,
    );
  }
};

export const moveLabel = async (ctx, { number, from, to, via = TRANSITION_VIA.CLI }) => {
  const { gh, config } = ctx;

  assertMovableLabels({ from, to, config });

  const transition = findTransition({ from, to, via });
  const item = await gh.getIssue(number);

  assertItemFitsTransition({ item, number, transition, config });

  if (from === NO_LABEL && checkHasLabelKey(item, config, to)) {
    return { ok: true, number, from, to, changed: false };
  }

  await assertGuardPasses(ctx, { item, number, transition });

  await applyTransition(ctx, { number, from, to });

  return { ok: true, number, from, to, changed: true };
};

const USAGE =
  'usage: labels.mjs move <issue-or-pr> <from-key|none> <to-key|none> [--dry-run] | sync-approved <pr> [--dry-run]';

const runMove = async (ctx, { target, from, to }) => {
  const result = await moveLabel(ctx, {
    number: parseItemNumber(target, 'issue-or-pr'),
    from,
    to,
  });

  return { output: withDryRunReport(ctx, result) };
};

const runSyncApproved = async (ctx, { target }) => {
  const result = await syncApproved(ctx, { number: parseItemNumber(target, 'pr') });

  return { output: withDryRunReport(ctx, { ok: true, ...result }) };
};

export const main = async (argList, createCtx = createContext) => {
  const { values, positionals } = parseArgs({
    args: argList,
    allowPositionals: true,
    options: { 'dry-run': { type: 'boolean', default: false } },
  });
  const [command, target, from, to] = positionals;

  if (command === 'move' && to !== undefined) {
    return runMove(createCtx({ dryRun: values['dry-run'] }), { target, from, to });
  }

  if (command === 'sync-approved' && target !== undefined) {
    return runSyncApproved(createCtx({ dryRun: values['dry-run'] }), { target });
  }

  throw createUsageError(USAGE);
};

if (import.meta.main) {
  await runCli(main);
}
