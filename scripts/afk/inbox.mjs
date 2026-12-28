import { parseArgs } from 'node:util';

import { createUsageError, runCli } from './cli.mjs';
import { FIRST_INDEX, ISO_DATE_LENGTH, LAST_INDEX } from './constants.mjs';
import { createContext } from './context.mjs';
import { evaluateGates, WAITING_ON } from './gates.mjs';
import { checkHasLabelKey, checkIsInputAnswered, findLastLabelEvent } from './labels.mjs';
import { listAgentCommentList, stripMarker } from './markers.mjs';

const EMPTY_LIST_LENGTH = 0;
const REASON_LENGTH_LIMIT = 160;
const BLOCKING_LABELS_GATE = 'blocking-labels';

const ISSUE_ACTION_MAP = {
  needsInput: 'answer the question',
  needsHuman: 'decide, then remove "needs human"',
  initialConcept: 'accept or close the concept',
};
const GATE_ACTION_MAP = {
  approved: 'set "approved"',
  verdict: 'accept or reject the deviation',
  'human-threads': 'resolve the review threads',
  [BLOCKING_LABELS_GATE]: 'remove the blocking label',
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

const listIssueEntries = async (ctx, labelKey) => {
  const { gh, config } = ctx;
  const itemList = await gh.listIssues({ labelList: [config.labels[labelKey]] });

  return Promise.all(
    itemList.filter(checkIsIssue).map(async (item) =>
      labelKey === 'needsInput' && (await checkIsInputAnswered(ctx, { number: item.number }))
        ? null
        : toEntry(item, {
            action: ISSUE_ACTION_MAP[labelKey],
            since: await getLabelTime(ctx, { item, labelKey }),
            reason: await readReason(ctx, { number: item.number }),
          }),
    ),
  );
};

const listOwnerActions = ({ gateList, waitingOnList }) => {
  if (!waitingOnList.every((name) => OWNER_CAN_ACT_SET.has(name))) {
    return [];
  }

  const nameList = gateList
    .filter((gate) => gate.waitingOn === WAITING_ON.HUMAN)
    .map((gate) => gate.gate);
  // "needs human" of a risky path goes away with the approval, so it is no action of its own.
  const ownList = nameList.filter((name) => name !== BLOCKING_LABELS_GATE);

  return (ownList.length === EMPTY_LIST_LENGTH ? nameList : ownList).map(
    (name) => GATE_ACTION_MAP[name] ?? name,
  );
};

const readPullEntry = async (ctx, pull) => {
  const actionList = listOwnerActions(await evaluateGates(ctx, { number: pull.number }));

  return actionList.length === EMPTY_LIST_LENGTH
    ? null
    : toEntry(pull, {
        action: actionList.join(', '),
        since: checkHasLabelKey(pull, ctx.config, 'needsHuman')
          ? await getLabelTime(ctx, { item: pull, labelKey: 'needsHuman' })
          : pull.created_at,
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
