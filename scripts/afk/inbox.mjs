import { parseArgs } from 'node:util';

import { createUsageError, runCli } from './cli.mjs';
import { FIRST_INDEX, ISO_DATE_LENGTH, LAST_INDEX } from './constants.mjs';
import { createContext } from './context.mjs';
import {
  BLOCKING_LABELS_REASON,
  evaluateGates,
  LABEL_CARRIER,
  REVIEWER_ROLE_BY_TYPE,
  VERDICT_REASON,
  WAITING_ON,
} from './gates.mjs';
import { checkIsInputAnswered, findLastLabelEvent } from './labels.mjs';
import { listAgentCommentList, stripMarker } from './markers.mjs';
import { checkIsDecidedConcept } from './queue.mjs';
import { REQUIREMENT_REASON } from './requirements.mjs';
import { findLatestReview } from './review.mjs';

const EMPTY_LIST_LENGTH = 0;
const REASON_LENGTH_LIMIT = 160;
const BLOCKING_LABELS_GATE = 'blocking-labels';

const ISSUE_ACTION_MAP = {
  needsInput: 'answer the question',
  needsHuman: 'decide, then remove "needs human"',
  initialConcept: 'accept or close the concept',
};
const VERDICT_ACTION_MAP = {
  [VERDICT_REASON.WAITS_ON_OWNER]: () => 'accept or reject the deviation',
  [REQUIREMENT_REASON.NO_CRITERIA]: ({ story }) => `add acceptance criteria to #${story}`,
};
const GATE_ACTION_MAP = {
  author: () => 'read it yourself: the author or the fork is not trusted',
  approved: () => 'set "approved"',
  verdict: (detail) => VERDICT_ACTION_MAP[detail.reason]?.(detail),
  // Waits together with the verdict, for the same reason.
  mustfix: () => null,
  'human-threads': () => 'answer the review threads',
};
// The runner updates a pull request behind `main` by itself, so the owner need not wait for it.
const OWNER_CAN_ACT_SET = new Set([WAITING_ON.HUMAN, WAITING_ON.MAIN]);

const getLabelTime = async ({ gh, config }, { item, labelKey }) =>
  findLastLabelEvent(await gh.listEvents(item.number), config.labels[labelKey])?.created_at ??
  item.created_at;

const cleanLine = (line) => line.replace(/^[#>*\s-]+/, '').trim();

// The first line an agent wrote is the summary of what it needs.
const readReason = async ({ gh, config }, { number }) => {
  const commentList = listAgentCommentList(await gh.listComments(number), config.humans);
  const line = stripMarker(commentList.at(LAST_INDEX)?.comment.body)
    .split('\n')
    .map(cleanLine)
    .find((text) => text !== '');

  return line?.slice(FIRST_INDEX, REASON_LENGTH_LIMIT) ?? null;
};

const toEntry = (item, fieldMap) => ({
  number: item.number,
  title: item.title,
  url: item.html_url,
  ...fieldMap,
});

const checkIsIssue = (item) => item.pull_request === undefined;

// An approved concept keeps the label "initial concept", and the owner has answered it.
const checkIsAnswered = async (ctx, { item, labelKey }) =>
  (labelKey === 'needsInput' && (await checkIsInputAnswered(ctx, { number: item.number }))) ||
  (labelKey === 'initialConcept' && checkIsDecidedConcept(item, ctx.config));

const listIssueEntries = async (ctx, labelKey) => {
  const { gh, config } = ctx;
  const itemList = await gh.listIssues({ labelList: [config.labels[labelKey]] });

  return Promise.all(
    itemList.filter(checkIsIssue).map(async (item) =>
      (await checkIsAnswered(ctx, { item, labelKey }))
        ? null
        : toEntry(item, {
            action: ISSUE_ACTION_MAP[labelKey],
            since: await getLabelTime(ctx, { item, labelKey }),
            reason: await readReason(ctx, { number: item.number }),
          }),
    ),
  );
};

// A gate or a reason that is new here still shows up, only without advice.
const getGateAction = ({ gate, detail }) => {
  const action = GATE_ACTION_MAP[gate]?.(detail);

  return action === undefined ? `look at the gate "${gate}"` : action;
};

/*
 * A label of the story has the line of the story, so only the labels of the pull request count.
 * "needs human" is hidden while the owner has another action: the approval of a risky path removes
 * it. Without a risky path it shows up after that action. "needs input" is never hidden.
 */
const listLabelActions = ({ detail }, { needsHumanLabel, hasOtherAction }) => {
  if (detail.reason === BLOCKING_LABELS_REASON.STORY_NOT_FOUND) {
    return [`correct the branch: there is no story #${detail.story}`];
  }

  return detail.carrierList
    .filter(({ on, label }) => {
      const isCovered = hasOtherAction && label === needsHumanLabel;

      return on === LABEL_CARRIER.PULL && !isCovered;
    })
    .map(({ label }) => `decide, then remove "${label}"`);
};

const checkHasQuestion = (gateList, needsInputLabel) =>
  gateList
    .filter((gate) => gate.gate === BLOCKING_LABELS_GATE)
    .flatMap(({ detail }) => detail?.carrierList ?? [])
    .some(({ on, label }) => on === LABEL_CARRIER.PULL && label === needsInputLabel);

export const listOwnerActions = (
  { gateList, waitingOnList },
  { needsHumanLabel, hasOpenQuestion = false },
) => {
  const checkOwnerCanAct = (name) =>
    OWNER_CAN_ACT_SET.has(name) || (hasOpenQuestion && name === WAITING_ON.REVIEWER);

  if (!waitingOnList.every(checkOwnerCanAct)) {
    return [];
  }

  const humanGateList = gateList.filter((gate) => gate.waitingOn === WAITING_ON.HUMAN);
  const actionList = humanGateList
    .filter((gate) => gate.gate !== BLOCKING_LABELS_GATE)
    .map(getGateAction)
    .filter((action) => action !== null);
  const labelActionList = humanGateList
    .filter((gate) => gate.gate === BLOCKING_LABELS_GATE)
    .flatMap((gate) =>
      listLabelActions(gate, {
        needsHumanLabel,
        hasOtherAction: actionList.length > EMPTY_LIST_LENGTH,
      }),
    );

  return [...actionList, ...labelActionList];
};

// No reviewer takes a pull request with an open question, so its missing verdict waits on the owner.
const checkHasOpenQuestion = async (ctx, { number, gateList }) =>
  checkHasQuestion(gateList, ctx.config.labels.needsInput) &&
  !(await checkIsInputAnswered(ctx, { number }));

// The owner can act since the verdict; without one, since the pull request exists.
const readPullWaitStart = async ({ gh, config }, { pull, type }) => {
  const latest = findLatestReview({
    commentList: await gh.listComments(pull.number),
    config,
    role: REVIEWER_ROLE_BY_TYPE[type],
  });

  return latest?.comment.created_at ?? pull.created_at;
};

const readPullEntry = async (ctx, pull) => {
  const gates = await evaluateGates(ctx, { number: pull.number });
  const actionList = listOwnerActions(gates, {
    needsHumanLabel: ctx.config.labels.needsHuman,
    hasOpenQuestion: await checkHasOpenQuestion(ctx, {
      number: pull.number,
      gateList: gates.gateList,
    }),
  });

  return actionList.length === EMPTY_LIST_LENGTH
    ? null
    : toEntry(pull, {
        action: actionList.join('; '),
        since: await readPullWaitStart(ctx, { pull, type: gates.type }),
        reason: null,
      });
};

const listPullEntries = async (ctx) => {
  const pullList = await ctx.gh.listOpenPulls();

  return Promise.all(
    pullList.filter((pull) => pull.draft !== true).map((pull) => readPullEntry(ctx, pull)),
  );
};

export const listInbox = async (ctx) => {
  const entryListList = await Promise.all([
    ...Object.keys(ISSUE_ACTION_MAP).map((labelKey) => listIssueEntries(ctx, labelKey)),
    listPullEntries(ctx),
  ]);

  return entryListList
    .flat()
    .filter((entry) => entry !== null)
    .toSorted((first, second) => Date.parse(first.since) - Date.parse(second.since));
};

const formatEntry = ({ number, title, url, action, since, reason }) =>
  [
    `#${number} ${title}`,
    `  ${action} (since ${since.slice(FIRST_INDEX, ISO_DATE_LENGTH)})`,
    ...(reason === null ? [] : [`  ${reason}`]),
    `  ${url}`,
  ].join('\n');

export const main = async (argList, createCtx = createContext) => {
  const { values, positionals } = parseArgs({
    args: argList,
    allowPositionals: true,
    options: { json: { type: 'boolean', default: false } },
  });

  if (positionals.length > EMPTY_LIST_LENGTH) {
    throw createUsageError('usage: pnpm afk:inbox [--json]');
  }

  // A dry run: the gates plan their label changes and make none.
  const itemList = await listInbox(createCtx({ dryRun: true }));

  if (values.json) {
    return { output: { ok: true, itemList } };
  }

  return {
    output:
      itemList.length === EMPTY_LIST_LENGTH
        ? 'Nothing waits on you.'
        : itemList.map(formatEntry).join('\n\n'),
  };
};

if (import.meta.main) {
  await runCli(main);
}
