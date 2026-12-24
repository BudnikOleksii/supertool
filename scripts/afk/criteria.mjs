import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

import { createRefusal, createUsageError, parseItemNumber, runCli } from './cli.mjs';
import { readReviewFile } from './comment.mjs';
import { createContext } from './context.mjs';
import { redactText } from './redact.mjs';
import {
  readPullRequirements,
  readStoryRequirements,
  REQUIREMENT_REASON,
} from './requirements.mjs';
import { buildStoryReview } from './review.mjs';

const USAGE =
  'usage: criteria.mjs list <pr> [--replay] | list --issue <n> | check <pr> --sha <commit> --review-file <json> --body-file <path>; both commands only read';
const COMMAND = { LIST: 'list', CHECK: 'check' };

const readRequirements = async (ctx, { target, issue, isReplay }) => {
  if (issue !== undefined) {
    return readStoryRequirements(ctx, { number: parseItemNumber(issue, 'issue') });
  }

  const pull = await ctx.gh.getPull(parseItemNumber(target, 'pr'));

  return readPullRequirements(ctx, { pull, isReplay });
};

const parseCommand = (argList) => {
  const { values, positionals } = parseArgs({
    args: argList,
    allowPositionals: true,
    options: {
      issue: { type: 'string' },
      replay: { type: 'boolean', default: false },
      sha: { type: 'string' },
      'review-file': { type: 'string' },
      'body-file': { type: 'string' },
    },
  });
  const [command, target] = positionals;
  const isList =
    command === COMMAND.LIST && (target === undefined) !== (values.issue === undefined);
  const isCheck =
    command === COMMAND.CHECK &&
    target !== undefined &&
    [values.sha, values['review-file'], values['body-file']].every((value) => value !== undefined);

  if ((!isList && !isCheck) || (values.replay && target === undefined)) {
    throw createUsageError(USAGE);
  }

  return { target, values, isList };
};

const checkReview = (ctx, { target, values, requirements }) => {
  if (requirements === null) {
    throw createRefusal(
      REQUIREMENT_REASON.NOT_A_STORY,
      `pull request ${target} does not implement a story`,
    );
  }

  const { body, markerFieldMap } = buildStoryReview(ctx, {
    requirements,
    sha: values.sha,
    body: readFileSync(values['body-file'], 'utf8'),
    review: readReviewFile(values['review-file']),
  });

  const { text } = redactText({ text: body, ...ctx.redaction });

  return { ok: true, ...markerFieldMap, body: text };
};

/*
 * `check` computes the verdict of a review file and prints the comment without posting it, for any
 * commit of the pull request, also of a merged one: that is how a change of the reviewer is tried
 * on past pull requests. So it is always a replay, and `list --replay` gives the items for it.
 */
export const main = async (argList, createCtx = createContext) => {
  const { target, values, isList } = parseCommand(argList);
  const ctx = createCtx({ dryRun: true });
  const requirements = await readRequirements(ctx, {
    target,
    issue: values.issue,
    isReplay: !isList || values.replay,
  });

  return {
    output: isList
      ? { ok: true, isStory: requirements !== null, ...requirements }
      : checkReview(ctx, { target, values, requirements }),
  };
};

if (import.meta.main) {
  await runCli(main);
}
