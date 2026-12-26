import { parseArgs } from 'node:util';

import { EMPTY_LENGTH } from '../ops/changed-areas.mjs';
import { AfkError, runCli } from './cli.mjs';
import { createContext, withDryRunReport } from './context.mjs';
import { GhError } from './gh.mjs';
import { FROM_LABEL_MISSING_CODE, moveLabel, TRANSITION_VIA } from './labels.mjs';
import { checkIsTrustedLogin } from './markers.mjs';

const BLOCKED_BY_LINE_PATTERN = /^[ \t>*_-]*Blocked by\b(?<blockers>[^\n]*)$/gim;
const ISSUE_REFERENCE_PATTERN = /(?<![\w/])#(?<number>\d+)\b/g;
const CLOSED_STATE = 'closed';
const MISSING_STATE = 'missing';

export const parseBlockerNumberList = (body) => {
  const lineList = [...(body ?? '').matchAll(BLOCKED_BY_LINE_PATTERN)].map(
    ({ groups }) => groups.blockers,
  );
  const numberList = lineList.flatMap((line) =>
    [...line.matchAll(ISSUE_REFERENCE_PATTERN)].map(({ groups }) => Number(groups.number)),
  );

  return [...new Set(numberList)];
};

const readIssueState = async (gh, number) => {
  try {
    const { state } = await gh.getIssue(number);

    return state;
  } catch (error) {
    if (!(error instanceof GhError) || !error.isNotFound) {
      throw error;
    }

    return MISSING_STATE;
  }
};

const createBlockerStateReader = (gh) => {
  const stateByNumber = new Map();

  return async (number) => {
    if (!stateByNumber.has(number)) {
      stateByNumber.set(number, await readIssueState(gh, number));
    }

    return stateByNumber.get(number);
  };
};

const listOpenBlockerList = async (blockerNumberList, readBlockerState) => {
  const openBlockerList = [];

  for (const blockerNumber of blockerNumberList) {
    const state = await readBlockerState(blockerNumber);

    if (state !== CLOSED_STATE) {
      openBlockerList.push(blockerNumber);
    }
  }

  return openBlockerList;
};

const listBlockedStoryList = async ({ gh, config }) => {
  const issueList = await gh.listIssues({
    labelList: [config.labels.story, config.labels.blocked],
  });

  return issueList.filter((issue) => issue.pull_request === undefined);
};

// The list of GitHub can still have a story whose label another run took away seconds ago.
const moveToReady = async (ctx, number) => {
  try {
    await moveLabel(ctx, { number, from: 'blocked', to: 'ready', via: TRANSITION_VIA.UNBLOCK });

    return true;
  } catch (error) {
    if (!(error instanceof AfkError) || error.code !== FROM_LABEL_MISSING_CODE) {
      throw error;
    }

    return false;
  }
};

const unblockStory = async (ctx, { issue: { number, user, body }, readBlockerState }) => {
  if (!checkIsTrustedLogin(user?.login, ctx.config.humans)) {
    return { skipped: { number, reason: 'untrusted-author' } };
  }

  const blockerNumberList = parseBlockerNumberList(body);

  if (blockerNumberList.length === EMPTY_LENGTH) {
    return { skipped: { number, reason: 'no-blockers-listed' } };
  }

  const openBlockerList = await listOpenBlockerList(blockerNumberList, readBlockerState);

  if (openBlockerList.length > EMPTY_LENGTH) {
    return { stillBlocked: { number, openBlockerList } };
  }

  return (await moveToReady(ctx, number))
    ? { unblocked: { number, blockerNumberList } }
    : { skipped: { number, reason: 'no-longer-blocked' } };
};

export const unblockStories = async (ctx) => {
  const candidateList = await listBlockedStoryList(ctx);
  const readBlockerState = createBlockerStateReader(ctx.gh);
  const resultList = [];

  for (const issue of candidateList) {
    resultList.push(await unblockStory(ctx, { issue, readBlockerState }));
  }

  return {
    ok: true,
    unblockedList: resultList.map(({ unblocked }) => unblocked).filter(Boolean),
    stillBlockedList: resultList.map(({ stillBlocked }) => stillBlocked).filter(Boolean),
    skippedList: resultList.map(({ skipped }) => skipped).filter(Boolean),
  };
};

export const main = async (argList, createCtx = createContext) => {
  const { values } = parseArgs({
    args: argList,
    options: { 'dry-run': { type: 'boolean', default: false } },
  });
  const ctx = createCtx({ dryRun: values['dry-run'] });

  return { output: withDryRunReport(ctx, await unblockStories(ctx)) };
};

if (import.meta.main) {
  await runCli(main);
}
