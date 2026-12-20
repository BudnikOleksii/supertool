import { parseArgs } from 'node:util';

import { runCli } from './cli.mjs';
import { createContext, withDryRunReport } from './context.mjs';
import { GhError } from './gh.mjs';
import { moveLabel, TRANSITION_VIA } from './labels.mjs';
import { checkIsTrustedLogin } from './markers.mjs';

const BLOCKED_BY_LINE_PATTERN = /^[ \t>*_-]*Blocked by\b([^\n]*)$/gim;
const ISSUE_REFERENCE_PATTERN = /(?<![\w/])#(\d+)\b/g;
const CLOSED_STATE = 'closed';
const MISSING_STATE = 'missing';

export const parseBlockerNumberList = (body) => {
  const lineList = [...(body ?? '').matchAll(BLOCKED_BY_LINE_PATTERN)].map((match) => match[1]);
  const numberList = lineList.flatMap((line) =>
    [...line.matchAll(ISSUE_REFERENCE_PATTERN)].map((match) => Number(match[1])),
  );

  return [...new Set(numberList)];
};

const createBlockerStateReader = (gh) => {
  const stateByNumber = new Map();

  return async (number) => {
    if (!stateByNumber.has(number)) {
      try {
        stateByNumber.set(number, (await gh.getIssue(number)).state);
      } catch (error) {
        if (!(error instanceof GhError) || !error.isNotFound) {
          throw error;
        }

        stateByNumber.set(number, MISSING_STATE);
      }
    }

    return stateByNumber.get(number);
  };
};

export const unblockStories = async (ctx) => {
  const { gh, config } = ctx;
  const candidateList = (
    await gh.listIssues({ labelList: [config.labels.story, config.labels.blocked] })
  ).filter((issue) => issue.pull_request === undefined);
  const readBlockerState = createBlockerStateReader(gh);
  const unblockedList = [];
  const stillBlockedList = [];
  const skippedList = [];

  for (const issue of candidateList) {
    if (!checkIsTrustedLogin(issue.user?.login, config.humans)) {
      skippedList.push({ number: issue.number, reason: 'untrusted-author' });
      continue;
    }

    const blockerNumberList = parseBlockerNumberList(issue.body);

    if (blockerNumberList.length === 0) {
      skippedList.push({ number: issue.number, reason: 'no-blockers-listed' });
      continue;
    }

    const openBlockerList = [];

    for (const blockerNumber of blockerNumberList) {
      if ((await readBlockerState(blockerNumber)) !== CLOSED_STATE) {
        openBlockerList.push(blockerNumber);
      }
    }

    if (openBlockerList.length > 0) {
      stillBlockedList.push({ number: issue.number, openBlockerList });
      continue;
    }

    await moveLabel(ctx, {
      number: issue.number,
      from: 'blocked',
      to: 'ready',
      via: TRANSITION_VIA.UNBLOCK,
    });
    unblockedList.push({ number: issue.number, blockerNumberList });
  }

  return { ok: true, unblockedList, stillBlockedList, skippedList };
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
