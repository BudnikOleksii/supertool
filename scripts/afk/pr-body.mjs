import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

import { getClaimState } from './claim.mjs';
import { createRefusal, createUsageError, parseItemNumber, runCli } from './cli.mjs';
import { prepareCommentBody } from './comment.mjs';
import { createContext, withDryRunReport } from './context.mjs';
import { checkIsForkHead } from './gates.mjs';
import { assertAgentId, checkIsTrustedLogin, stripMarker } from './markers.mjs';

export const PR_BODY_REASON = {
  NOT_OPEN: 'pr-not-open',
  FORK_HEAD: 'fork-head',
  UNTRUSTED_AUTHOR: 'untrusted-author',
  NOT_A_STORY_BRANCH: 'not-a-story-branch',
  NOT_CLAIMED: 'branch-not-claimed-by-agent',
  EMPTY_BODY: 'empty-body',
};

const BODY_KIND = 'body';
const OPEN_STATE = 'open';
const STDIN_FILE_DESCRIPTOR = 0;
const STDIN_ALIAS = '-';
const STORY_BRANCH_PATTERN = /^TOOLS-([1-9][0-9]*)\/./;

const USAGE =
  'usage: pr-body.mjs <pr> --agent <role>-<n> --body-file <path> ("-" reads stdin) [--dry-run]';

export const parseStoryBranch = (ref) => {
  const match = STORY_BRANCH_PATTERN.exec(ref ?? '');

  return match === null ? null : Number(match[1]);
};

const findOwnClaim = ({ holder, staleList }, agent) => {
  if (holder !== null) {
    return holder.agent === agent ? holder : null;
  }

  const latestStale = staleList.at(-1);

  return latestStale?.agent === agent ? latestStale : null;
};

const assertEditablePull = (ctx, pull) => {
  const { number } = pull;

  if (pull.state !== OPEN_STATE) {
    throw createRefusal(PR_BODY_REASON.NOT_OPEN, `#${number} is ${pull.state}, not open`);
  }

  if (checkIsForkHead(pull)) {
    throw createRefusal(PR_BODY_REASON.FORK_HEAD, `#${number} comes from a fork`);
  }

  if (!checkIsTrustedLogin(pull.user?.login, ctx.config.humans)) {
    throw createRefusal(
      PR_BODY_REASON.UNTRUSTED_AUTHOR,
      `#${number} was opened by ${pull.user?.login}, who is not in humans`,
    );
  }

  const issue = parseStoryBranch(pull.head.ref);

  if (issue === null) {
    throw createRefusal(
      PR_BODY_REASON.NOT_A_STORY_BRANCH,
      `the head branch "${pull.head.ref}" of #${number} is not a TOOLS-<issue>/* branch`,
    );
  }

  return issue;
};

export const editPullBody = async (ctx, { number, agent, body }) => {
  const { gh, config, now } = ctx;
  const { role } = assertAgentId(agent, config);
  const pull = await gh.getPull(number);
  const issue = assertEditablePull(ctx, pull);
  const claimState = getClaimState({
    commentList: await gh.listComments(issue),
    config,
    now: now(),
  });

  // The agent's claim on the TOOLS-<issue>/* issue is what makes this PR its story; no label check.
  if (findOwnClaim(claimState, agent) === null) {
    throw createRefusal(
      PR_BODY_REASON.NOT_CLAIMED,
      `#${issue} (the story of ${pull.head.ref}) is not claimed by ${agent}`,
      { holder: claimState.holder?.agent ?? null },
    );
  }

  const text = stripMarker(body.trimStart()).trim();

  if (text === '') {
    throw createRefusal(PR_BODY_REASON.EMPTY_BODY, 'the new PR body is empty');
  }

  const prepared = prepareCommentBody({
    marker: { role, agent, kind: BODY_KIND, issue, at: now().toISOString() },
    body: `${text}\n`,
    redaction: ctx.redaction,
  });

  await gh.updatePullBody(number, prepared.body);

  return {
    ok: true,
    pr: number,
    issue,
    branch: pull.head.ref,
    agent,
    redactionCount: prepared.redactionCount,
  };
};

const readBody = (bodyFile) =>
  readFileSync(bodyFile === STDIN_ALIAS ? STDIN_FILE_DESCRIPTOR : bodyFile, 'utf8');

export const main = async (argList, createCtx = createContext) => {
  const { values, positionals } = parseArgs({
    args: argList,
    allowPositionals: true,
    options: {
      agent: { type: 'string' },
      'body-file': { type: 'string' },
      'dry-run': { type: 'boolean', default: false },
    },
  });
  const [target] = positionals;

  if (target === undefined || values.agent === undefined || values['body-file'] === undefined) {
    throw createUsageError(USAGE);
  }

  const number = parseItemNumber(target, 'pr');
  const ctx = createCtx({ dryRun: values['dry-run'] });

  assertAgentId(values.agent, ctx.config);

  const result = await editPullBody(ctx, {
    number,
    agent: values.agent,
    body: readBody(values['body-file']),
  });

  return { output: withDryRunReport(ctx, result) };
};

if (import.meta.main) {
  await runCli(main);
}
