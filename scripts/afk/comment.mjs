import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

import { EMPTY_LENGTH, NEXT_INDEX_OFFSET } from '../ops/changed-areas.mjs';
import { createRefusal, createUsageError, parseItemNumber, runCli } from './cli.mjs';
import { createContext, withDryRunReport } from './context.mjs';
import {
  assertAgentId,
  classifyComment,
  COMMENT_ORIGIN,
  formatMarker,
  ORCHESTRATOR,
} from './markers.mjs';
import { redactText } from './redact.mjs';
import { DEVIATION_KIND, prepareDeviation } from './requirements.mjs';
import { checkIsReviewMarker, createImmutableVerdictRefusal, prepareReview } from './review.mjs';

const STDIN_FILE_DESCRIPTOR = 0;
const STDIN_ALIAS = '-';
const KEY_START_INDEX = 0;
const PAPERCUT_KIND = 'papercut';
const PAPERCUT_TARGET = 'papercuts';
const COMMAND_SET = new Set(['post', 'edit']);

export const prepareCommentBody = ({ marker, body, redaction }) => {
  const { text, redactionCount } = redactText({ text: body, ...redaction });

  return { body: `${formatMarker(marker)}\n${text}`, redactionCount };
};

export const postComment = async ({ gh, redaction }, { number, marker, body }) => {
  const prepared = prepareCommentBody({ marker, body, redaction });
  const comment = await gh.createComment(number, prepared.body);

  return { ...comment, body: prepared.body, redactionCount: prepared.redactionCount };
};

export const editComment = async ({ gh, redaction }, { commentId, marker, body }) => {
  const prepared = prepareCommentBody({ marker, body, redaction });
  const comment = await gh.updateComment(commentId, prepared.body);

  return { ...comment, body: prepared.body, redactionCount: prepared.redactionCount };
};

export const editAgentComment = async (ctx, { commentId, marker, body }) => {
  const current = classifyComment(await ctx.gh.getComment(commentId), ctx.config.humans);

  // A marker that cannot be read has no kind: nobody knows whose comment it is.
  if (current.origin !== COMMENT_ORIGIN.AGENT || current.marker.kind === undefined) {
    throw createRefusal(
      'not-an-agent-comment',
      `comment ${commentId} carries no trusted and readable afk marker; agents edit only their own comments`,
    );
  }

  const isFromOrchestrator = marker.agent === ORCHESTRATOR.agent;
  const isOrchestratorComment = current.marker.agent === ORCHESTRATOR.agent;

  if (isFromOrchestrator !== isOrchestratorComment) {
    throw createRefusal(
      'not-its-own-comment',
      `comment ${commentId} was posted by ${current.marker.agent}, not by ${marker.agent}; a role and ${ORCHESTRATOR.agent} never edit each other's comments`,
    );
  }

  return editComment(ctx, { commentId, marker, body });
};

const parseExtraEntryList = (setList) =>
  setList.map((entry) => {
    const separatorIndex = entry.indexOf('=');

    if (separatorIndex <= KEY_START_INDEX) {
      throw createUsageError(`--set expects key=value, got "${entry}"`);
    }

    return [
      entry.slice(KEY_START_INDEX, separatorIndex),
      entry.slice(separatorIndex + NEXT_INDEX_OFFSET),
    ];
  });

const buildMarker = ({ agent, kind, set }, config) => {
  if (agent !== ORCHESTRATOR.agent) {
    const { role } = assertAgentId(agent, config);

    return { role, agent, kind, ...Object.fromEntries(parseExtraEntryList(set)) };
  }

  if (kind !== ORCHESTRATOR.kind || set.length > EMPTY_LENGTH) {
    throw createUsageError(
      `${ORCHESTRATOR.agent} is not a role: it posts --kind ${ORCHESTRATOR.kind} only, without --set`,
    );
  }

  return ORCHESTRATOR;
};

const readBody = ({ body, 'body-file': bodyFile }) => {
  if (body !== undefined) {
    return body;
  }

  if (bodyFile === undefined) {
    throw createUsageError('pass --body <text> or --body-file <path> ("-" reads stdin)');
  }

  return readFileSync(bodyFile === STDIN_ALIAS ? STDIN_FILE_DESCRIPTOR : bodyFile, 'utf8');
};

export const readReviewFile = (path) => {
  const text = readFileSync(path, 'utf8');

  try {
    return JSON.parse(text);
  } catch (error) {
    throw createUsageError(`${path} is not valid JSON: ${error.message}`);
  }
};

const parseCommand = (argList) => {
  const { values, positionals } = parseArgs({
    args: argList,
    allowPositionals: true,
    options: {
      agent: { type: 'string' },
      kind: { type: 'string' },
      set: { type: 'string', multiple: true, default: [] },
      body: { type: 'string' },
      'body-file': { type: 'string' },
      'review-file': { type: 'string' },
      'dry-run': { type: 'boolean', default: false },
    },
  });
  const [command, target] = positionals;

  if (!COMMAND_SET.has(command) || target === undefined || values.agent === undefined) {
    throw createUsageError(
      'usage: comment.mjs post <issue-or-pr | papercuts> | edit <comment-id> --agent <role>-<n> --kind <kind> [--set key=value] (--body <text> | --body-file <path>) [--dry-run]; kind=review is post only and needs --set sha=<head sha>, then --review-file <json> on the pull request of a story, or --set verdict=pass|changes --set mustfix=<count> on any other; kind=deviation needs --set item=<story item>; kind=papercut goes to the target "papercuts", the shared issue, and nowhere else (the number of that issue takes any other kind, for example a report that closes it); the orchestrator session posts with --agent orchestrator-1 --kind report',
    );
  }

  return { command, target, values };
};

const assertPapercutTarget = ({ command, target, marker }) => {
  if (marker.kind === PAPERCUT_KIND && command === 'edit') {
    throw createUsageError(`a kind=${PAPERCUT_KIND} comment is not edited: post a new one`);
  }

  if (command === 'post' && (marker.kind === PAPERCUT_KIND) !== (target === PAPERCUT_TARGET)) {
    throw createUsageError(
      `--kind ${PAPERCUT_KIND} goes to the target "${PAPERCUT_TARGET}", and nothing else does`,
    );
  }
};

// One shared issue holds the papercuts, so nobody has to know its number.
const readPostTarget = async ({ gh, config }, target) => {
  if (target !== PAPERCUT_TARGET) {
    return parseItemNumber(target, 'issue-or-pr');
  }

  const itemList = await gh.listIssues({ labelList: [config.labels.papercut] });
  // GitHub lists pull requests among the issues.
  const issue = itemList.find((item) => item.pull_request === undefined);

  if (issue === undefined) {
    throw createRefusal(
      'no-papercut-issue',
      `no open issue has the label "${config.labels.papercut}"`,
    );
  }

  return issue.number;
};

const assertMarkerFitsCommand = ({ command, target, marker, reviewFile }) => {
  const isReview = checkIsReviewMarker(marker);

  assertPapercutTarget({ command, target, marker });

  if (isReview && command === 'edit') {
    throw createImmutableVerdictRefusal();
  }

  if (!isReview && reviewFile !== undefined) {
    throw createUsageError('--review-file goes with --kind review only');
  }

  if (marker.kind === DEVIATION_KIND && command === 'edit') {
    throw createUsageError(
      'a kind=deviation comment is not edited: it belongs to the wording of the item it names; post a new one',
    );
  }
};

const prepareDeviationMarker = async (ctx, { target, marker }) =>
  marker.kind === DEVIATION_KIND
    ? await prepareDeviation(ctx, { number: parseItemNumber(target, 'issue'), marker })
    : null;

const prepareReviewComment = async (ctx, { target, marker, body, reviewFile }) =>
  checkIsReviewMarker(marker)
    ? await prepareReview(ctx, {
        number: parseItemNumber(target, 'pr'),
        marker,
        body,
        review: reviewFile === undefined ? undefined : readReviewFile(reviewFile),
      })
    : null;

export const main = async (argList, createCtx = createContext) => {
  const { command, target, values } = parseCommand(argList);
  const ctx = createCtx({ dryRun: values['dry-run'] });
  const marker = buildMarker(values, ctx.config);
  const body = readBody(values);
  const reviewFile = values['review-file'];

  assertMarkerFitsCommand({ command, target, marker, reviewFile });

  const deviationMarker = await prepareDeviationMarker(ctx, { target, marker });
  const review = await prepareReviewComment(ctx, { target, marker, body, reviewFile });
  const comment =
    command === 'post'
      ? await postComment(ctx, {
          number: await readPostTarget(ctx, target),
          marker: review?.marker ?? deviationMarker ?? marker,
          body: review?.body ?? body,
        })
      : await editAgentComment(ctx, {
          commentId: parseItemNumber(target, 'comment-id'),
          marker,
          body,
        });

  return {
    output: withDryRunReport(ctx, {
      ok: true,
      command,
      commentId: comment.id,
      redactionCount: comment.redactionCount,
      ...(review === null ? {} : { review: review.report }),
    }),
  };
};

if (import.meta.main) {
  await runCli(main);
}
