import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

import { createRefusal, createUsageError, parseItemNumber, runCli } from './cli.mjs';
import { createContext, withDryRunReport } from './context.mjs';
import { assertAgentId, classifyComment, COMMENT_ORIGIN, formatMarker } from './markers.mjs';
import { redactText } from './redact.mjs';
import {
  assertReviewAllowed,
  checkIsReviewMarker,
  createImmutableVerdictRefusal,
} from './review.mjs';

const STDIN_FILE_DESCRIPTOR = 0;
const STDIN_ALIAS = '-';
const COMMAND_LIST = ['post', 'edit'];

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
  const current = await ctx.gh.getComment(commentId);

  if (classifyComment(current, ctx.config.humans).origin !== COMMENT_ORIGIN.AGENT) {
    throw createRefusal(
      'not-an-agent-comment',
      `comment ${commentId} carries no trusted afk marker; agents edit only their own comments`,
    );
  }

  return editComment(ctx, { commentId, marker, body });
};

const parseExtraEntryList = (setList) =>
  setList.map((entry) => {
    const separatorIndex = entry.indexOf('=');

    if (separatorIndex <= 0) {
      throw createUsageError(`--set expects key=value, got "${entry}"`);
    }

    return [entry.slice(0, separatorIndex), entry.slice(separatorIndex + 1)];
  });

const readBody = ({ body, 'body-file': bodyFile }) => {
  if (body !== undefined) {
    return body;
  }

  if (bodyFile === undefined) {
    throw createUsageError('pass --body <text> or --body-file <path> ("-" reads stdin)');
  }

  return readFileSync(bodyFile === STDIN_ALIAS ? STDIN_FILE_DESCRIPTOR : bodyFile, 'utf8');
};

export const main = async (argList, createCtx = createContext) => {
  const { values, positionals } = parseArgs({
    args: argList,
    allowPositionals: true,
    options: {
      agent: { type: 'string' },
      kind: { type: 'string' },
      set: { type: 'string', multiple: true, default: [] },
      body: { type: 'string' },
      'body-file': { type: 'string' },
      'dry-run': { type: 'boolean', default: false },
    },
  });
  const [command, target] = positionals;

  if (!COMMAND_LIST.includes(command) || target === undefined || values.agent === undefined) {
    throw createUsageError(
      'usage: comment.mjs post <issue-or-pr> | edit <comment-id> --agent <role>-<n> --kind <kind> [--set key=value] (--body <text> | --body-file <path>) [--dry-run]; kind=review is post only and needs --set sha=<head sha> --set verdict=pass|changes --set mustfix=<count>',
    );
  }

  const ctx = createCtx({ dryRun: values['dry-run'] });
  const { role } = assertAgentId(values.agent, ctx.config);
  const marker = {
    role,
    agent: values.agent,
    kind: values.kind,
    ...Object.fromEntries(parseExtraEntryList(values.set)),
  };
  const body = readBody(values);
  const isReview = checkIsReviewMarker(marker);

  if (isReview && command === 'edit') {
    throw createImmutableVerdictRefusal();
  }

  const review = isReview
    ? await assertReviewAllowed(ctx, { number: parseItemNumber(target, 'pr'), marker, body })
    : null;
  const comment =
    command === 'post'
      ? await postComment(ctx, { number: parseItemNumber(target, 'issue-or-pr'), marker, body })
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
      ...(review === null ? {} : { review }),
    }),
  };
};

if (import.meta.main) {
  await runCli(main);
}
