import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

import { createRefusal, createUsageError, runCli } from './cli.mjs';
import { MS_PER_MINUTE } from './constants.mjs';
import { createContext, withDryRunReport } from './context.mjs';
import { assertAgentId, parseMarker } from './markers.mjs';
import {
  assertIsComplete,
  assertIsNewTitle,
  checkIsIssue,
  createReportIssue,
  listMissingSections,
  normalizeTitle,
} from './reports.mjs';
import { getItemKind, ITEM_KIND, parseStoryItemList } from './requirements.mjs';

export const HUNT_BUG_LIMIT = 3;

const USAGE = `usage: pnpm afk:bugs list
       pnpm afk:bugs file --agent bug-hunter-<n> --title <text> --body-file <path> [--dry-run]`;
const COMMAND = { LIST: 'list', FILE: 'file' };
const HUNTER_ROLE = 'bug-hunter';
const BUG_KIND = 'bug';
const BUG_LABEL_KEY_LIST = ['bug', 'story'];
const OPEN_STATE = 'open';
const EMPTY_LIST_LENGTH = 0;
const REQUIRED_SECTION_LIST = ['Steps', 'Expected', 'Actual', 'Behaviour'];
const CRITERIA_SECTION = 'Acceptance criteria';
// The longest tick of the runner. Two hunts within this time count as one.
const HUNT_WINDOW_MINUTES = 120;
const HUNT_WINDOW_MS = HUNT_WINDOW_MINUTES * MS_PER_MINUTE;

const CRITERIA_TEXT = `## ${CRITERIA_SECTION}

1. A test reproduces the bug: it fails without the fix and passes with it. The pull request shows both runs.
2. \`pnpm gates\` is green in the last commit of the branch.`;

const listBugIssues = async ({ gh, config }) => {
  const itemList = await gh.listIssues({ labelList: [config.labels.bug], state: 'all' });

  return itemList.filter(checkIsIssue);
};

const checkHasItem = (body, kind) =>
  parseStoryItemList(body).some(({ id }) => getItemKind(id) === kind);

const addCriteria = (body) => `${body.trim()}\n\n${CRITERIA_TEXT}\n`;

const listReportProblems = (body) => [
  ...listMissingSections(body, REQUIRED_SECTION_LIST),
  ...(checkHasItem(body, ITEM_KIND.BEHAVIOUR)
    ? []
    : ['"## Behaviour" has no numbered list of what the app must do']),
  ...(checkHasItem(body, ITEM_KIND.ACCEPTANCE)
    ? [`"## ${CRITERIA_SECTION}" is added by the script`]
    : []),
  // An open code fence would swallow the criteria that the script adds.
  ...(checkHasItem(addCriteria(body), ITEM_KIND.ACCEPTANCE) ? [] : ['a code fence is not closed']),
];

const assertHasRoom = ({ config, now }, { issueList, agent }) => {
  const openCount = issueList.filter((issue) => issue.state === OPEN_STATE).length;

  if (openCount >= config.backpressure.bugs) {
    throw createRefusal('too-many-open-bugs', `${openCount} bugs are open: fix some first`);
  }

  const huntStart = now().getTime() - HUNT_WINDOW_MS;
  const huntCount = issueList.filter(
    (issue) => parseMarker(issue.body)?.agent === agent && Date.parse(issue.created_at) > huntStart,
  ).length;

  if (huntCount >= HUNT_BUG_LIMIT) {
    throw createRefusal(
      'hunt-limit',
      `at most ${HUNT_BUG_LIMIT} bugs within ${HUNT_WINDOW_MINUTES} minutes`,
    );
  }
};

const assertMayFile = async (ctx, { agent, title }) => {
  const issueList = await listBugIssues(ctx);

  assertIsNewTitle(issueList, { title, reason: 'known-bug' });
  assertHasRoom(ctx, { issueList, agent });
};

export const fileBug = async (ctx, { agent, title, body }) => {
  assertIsComplete(listReportProblems(body));
  await assertMayFile(ctx, { agent, title });

  const created = await createReportIssue(ctx, {
    marker: { role: HUNTER_ROLE, agent, kind: BUG_KIND },
    title,
    body: addCriteria(body),
    labelKeyList: BUG_LABEL_KEY_LIST,
  });

  return { ok: true, ...created };
};

const parseFileOptions = ({ agent, title, 'body-file': bodyFile }, config) => {
  if ([agent, title, bodyFile].includes(undefined) || normalizeTitle(title) === '') {
    throw createUsageError(USAGE);
  }

  if (assertAgentId(agent, config).role !== HUNTER_ROLE) {
    throw createUsageError(`only ${HUNTER_ROLE} files bugs, got "${agent}"`);
  }

  return { agent, title, body: readFileSync(bodyFile, 'utf8') };
};

const listBugs = async (ctx) => {
  const issueList = await listBugIssues(ctx);

  return {
    ok: true,
    bugList: issueList.map(({ number, title, state }) => ({ number, title, state })),
  };
};

export const main = async (argList, createCtx = createContext) => {
  const { values, positionals } = parseArgs({
    args: argList,
    allowPositionals: true,
    options: {
      agent: { type: 'string' },
      title: { type: 'string' },
      'body-file': { type: 'string' },
      'dry-run': { type: 'boolean', default: false },
    },
  });
  const [command, ...restList] = positionals;

  if (!Object.values(COMMAND).includes(command) || restList.length > EMPTY_LIST_LENGTH) {
    throw createUsageError(USAGE);
  }

  const ctx = createCtx({ dryRun: values['dry-run'] });

  if (command === COMMAND.LIST) {
    return { output: await listBugs(ctx) };
  }

  return {
    output: withDryRunReport(ctx, await fileBug(ctx, parseFileOptions(values, ctx.config))),
  };
};

if (import.meta.main) {
  await runCli(main);
}
