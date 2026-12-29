import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

import { createRefusal, createUsageError, parseItemNumber, runCli } from './cli.mjs';
import { postComment } from './comment.mjs';
import { createContext, withDryRunReport } from './context.mjs';
import { checkHasLabelKey, moveLabel } from './labels.mjs';
import {
  assertAgentId,
  checkIsTrustedLogin,
  listAgentCommentList,
  parseMarker,
} from './markers.mjs';
import { getBackpressure, ROLE_QUEUE_MAP } from './queue.mjs';
import {
  assertIsComplete,
  assertIsNewTitle,
  checkIsIssue,
  createReportIssue,
  listMissingSections,
  normalizeTitle,
  readSection,
} from './reports.mjs';

const USAGE = `usage: pnpm afk:ideas list
       pnpm afk:ideas file --agent researcher-<n> --area <area> --title <text> --body-file <path> [--dry-run]
       pnpm afk:ideas review <issue> --agent concept-reviewer-<n> --verdict worth|doubtful|duplicate [--duplicate-of <issue>] --body-file <path> [--dry-run]`;
const RESEARCHER_ROLE = 'researcher';
const REVIEWER_ROLE = 'concept-reviewer';
const IDEA_KIND = 'idea';
const REVIEW_KIND = 'concept-review';
const IDEA_LABEL_KEY_LIST = ['idea', 'propose'];
const OPEN_STATE = 'open';
const REOPENED_EVENT = 'reopened';
const LABELED_EVENT = 'labeled';
const FRESH_DAYS = 90;
const MS_PER_DAY = 86_400_000;
const EVIDENCE_SECTION = 'Evidence';
const REQUIRED_SECTION_LIST = [
  'Problem',
  'Hypothesis',
  EVIDENCE_SECTION,
  'Differs from',
  'Size',
  'Success metric',
];
// A link, or a file of the repository in backticks.
const EVIDENCE_PATTERN = /https?:\/\/\S|`[^`\s]+\.[a-z]+(?::\d[\d-]*)?`/;
const VERDICT = { WORTH: 'worth', DOUBTFUL: 'doubtful', DUPLICATE: 'duplicate' };
const VERDICT_TEXT_MAP = {
  [VERDICT.WORTH]: () => 'worth building',
  [VERDICT.DOUBTFUL]: () => 'doubtful',
  [VERDICT.DUPLICATE]: (duplicateOf) => `duplicate of #${duplicateOf}`,
};

const listIdeaIssues = async ({ gh, config }) => {
  const itemList = await gh.listIssues({ labelList: [config.labels.idea], state: 'all' });

  return itemList.filter(checkIsIssue);
};

// The marker of an outsider is forged, so it says nothing about the area.
const readArea = (issue, config) =>
  checkIsTrustedLogin(issue.user?.login, config.humans)
    ? (parseMarker(issue.body)?.area ?? null)
    : null;

const checkIsFresh = (issue, now) =>
  issue.state === OPEN_STATE ||
  now.getTime() - Date.parse(issue.created_at) < FRESH_DAYS * MS_PER_DAY;

// The first area of the config wins a tie.
const pickNextArea = (areaList) => {
  const lowestCount = Math.min(...areaList.map(({ freshCount }) => freshCount));

  return areaList.find(({ freshCount }) => freshCount === lowestCount).area;
};

export const listIdeas = async (ctx) => {
  const { config, now } = ctx;
  const issueList = await listIdeaIssues(ctx);
  const freshAreaList = issueList
    .filter((issue) => checkIsFresh(issue, now()))
    .map((issue) => readArea(issue, config));
  const areaList = config.focusAreas.map((area) => ({
    area,
    freshCount: freshAreaList.filter((freshArea) => freshArea === area).length,
  }));

  return {
    ok: true,
    nextArea: pickNextArea(areaList),
    areaList,
    ideaList: issueList.map((issue) => ({
      number: issue.number,
      title: issue.title,
      state: issue.state,
      area: readArea(issue, config),
    })),
  };
};

const listIdeaProblems = (body) => {
  const missingList = listMissingSections(body, REQUIRED_SECTION_LIST);
  const evidence = readSection(body, EVIDENCE_SECTION);

  return evidence === '' || EVIDENCE_PATTERN.test(evidence)
    ? missingList
    : [
        ...missingList,
        `"## ${EVIDENCE_SECTION}" names no link and no file of the repository in backticks`,
      ];
};

const assertHasRoom = async (ctx) => {
  const { openCount, limit, mustWait } = await getBackpressure(
    ctx,
    ROLE_QUEUE_MAP[RESEARCHER_ROLE].backpressure,
  );

  if (mustWait) {
    throw createRefusal(
      'too-many-open-ideas',
      `${openCount} of ${limit} ideas wait for a decision`,
    );
  }
};

export const fileIdea = async (ctx, { agent, area, title, body }) => {
  assertIsComplete(listIdeaProblems(body));
  assertIsNewTitle(await listIdeaIssues(ctx), { title, reason: 'known-idea' });
  await assertHasRoom(ctx);

  const created = await createReportIssue(ctx, {
    marker: { role: RESEARCHER_ROLE, agent, kind: IDEA_KIND, area },
    title,
    body,
    labelKeyList: IDEA_LABEL_KEY_LIST,
  });

  return { ok: true, area, ...created };
};

const assertIsProposed = (issue, config) => {
  const isProposed =
    checkIsIssue(issue) &&
    issue.state === OPEN_STATE &&
    checkHasLabelKey(issue, config, 'propose') &&
    checkIsTrustedLogin(issue.user?.login, config.humans);

  if (!isProposed) {
    throw createRefusal('not-proposed', `#${issue.number} is no open idea that waits for a review`);
  }
};

// Only an older idea can be the original, so two ideas never close each other.
const assertIsOriginal = async (ctx, { number, duplicateOf }) => {
  const issueList = await listIdeaIssues(ctx);
  const isKnown = issueList.some((issue) => issue.number === duplicateOf);

  if (!isKnown || duplicateOf >= number) {
    throw createRefusal('not-an-older-idea', `#${duplicateOf} is no idea older than #${number}`);
  }
};

// The owner has answered the verdict "duplicate" by opening the idea again.
const assertIsNotReopened = async ({ gh }, number) => {
  const eventList = await gh.listEvents(number);

  if (eventList.some(({ event }) => event === REOPENED_EVENT)) {
    throw createRefusal('opened-again', `the owner opened #${number} again: it is no duplicate`);
  }
};

/*
 * The review of this round only: when the owner opens a duplicate again, or puts "propose" back, the
 * idea needs a new opinion, and an older comment must not decide.
 */
const getRoundStart = async ({ gh, config }, number) => {
  const eventList = await gh.listEvents(number);
  const proposeLabel = config.labels.propose.toLowerCase();
  const startList = eventList
    .filter(
      ({ event, label }) =>
        event === REOPENED_EVENT ||
        (event === LABELED_EVENT && label.name.toLowerCase() === proposeLabel),
    )
    .map(({ created_at: createdAt }) => Date.parse(createdAt));

  return Math.max(...startList);
};

const findPostedReview = async (ctx, number) => {
  const { gh, config } = ctx;
  const roundStart = await getRoundStart(ctx, number);
  const commentList = listAgentCommentList(await gh.listComments(number), config.humans);

  return (
    commentList.findLast(
      ({ marker, comment }) =>
        marker.kind === REVIEW_KIND && Date.parse(comment.created_at) >= roundStart,
    )?.marker ?? null
  );
};

const postReview = async (ctx, { number, agent, verdict, duplicateOf, body }) => {
  await postComment(ctx, {
    number,
    marker: { role: REVIEWER_ROLE, agent, kind: REVIEW_KIND, verdict, duplicateOf },
    body: `## Concept review: ${VERDICT_TEXT_MAP[verdict](duplicateOf)}\n\n${body}`,
  });

  return { verdict };
};

export const reviewIdea = async (ctx, { number, agent, verdict, duplicateOf, body }) => {
  assertIsProposed(await ctx.gh.getIssue(number), ctx.config);

  if (verdict === VERDICT.DUPLICATE) {
    await assertIsOriginal(ctx, { number, duplicateOf });
    await assertIsNotReopened(ctx, number);
  }

  // A tick that stopped after its comment left the label: finish what that comment says.
  const review =
    (await findPostedReview(ctx, number)) ??
    (await postReview(ctx, { number, agent, verdict, duplicateOf, body }));

  await (review.verdict === VERDICT.DUPLICATE
    ? ctx.gh.closeIssue(number, { reason: 'not_planned' })
    : moveLabel(ctx, { number, from: 'propose', to: 'initialConcept' }));

  return { ok: true, number, verdict: review.verdict };
};

const assertRole = (agent, { role, config }) => {
  if (assertAgentId(agent, config).role !== role) {
    throw createUsageError(`only ${role} may do this, got "${agent}"`);
  }
};

const parseFileOptions = ({ agent, area, title, 'body-file': bodyFile }, config) => {
  if ([agent, area, title, bodyFile].includes(undefined) || normalizeTitle(title) === '') {
    throw createUsageError(USAGE);
  }

  assertRole(agent, { role: RESEARCHER_ROLE, config });

  if (!config.focusAreas.includes(area)) {
    throw createUsageError(`the area must be one of ${config.focusAreas.join(', ')}`);
  }

  return { agent, area, title, body: readFileSync(bodyFile, 'utf8') };
};

const parseReviewOptions = (values, { number, config }) => {
  const { agent, verdict, 'duplicate-of': duplicateOf, 'body-file': bodyFile } = values;
  const isDuplicate = verdict === VERDICT.DUPLICATE;

  if (
    [agent, bodyFile].includes(undefined) ||
    !Object.values(VERDICT).includes(verdict) ||
    isDuplicate !== (duplicateOf !== undefined)
  ) {
    throw createUsageError(USAGE);
  }

  assertRole(agent, { role: REVIEWER_ROLE, config });

  return {
    number: parseItemNumber(number, 'the issue'),
    agent,
    verdict,
    duplicateOf: isDuplicate ? parseItemNumber(duplicateOf, '--duplicate-of') : undefined,
    body: readFileSync(bodyFile, 'utf8'),
  };
};

const COMMAND_MAP = {
  list: { argCount: 0, run: listIdeas },
  file: {
    argCount: 0,
    run: (ctx, { values }) => fileIdea(ctx, parseFileOptions(values, ctx.config)),
  },
  review: {
    argCount: 1,
    run: (ctx, { values, number }) =>
      reviewIdea(ctx, parseReviewOptions(values, { number, config: ctx.config })),
  },
};

export const main = async (argList, createCtx = createContext) => {
  const { values, positionals } = parseArgs({
    args: argList,
    allowPositionals: true,
    options: {
      agent: { type: 'string' },
      area: { type: 'string' },
      title: { type: 'string' },
      verdict: { type: 'string' },
      'duplicate-of': { type: 'string' },
      'body-file': { type: 'string' },
      'dry-run': { type: 'boolean', default: false },
    },
  });
  const [name, ...restList] = positionals;
  const command = Object.hasOwn(COMMAND_MAP, name ?? '') ? COMMAND_MAP[name] : undefined;

  if (command === undefined || restList.length !== command.argCount) {
    throw createUsageError(USAGE);
  }

  const ctx = createCtx({ dryRun: values['dry-run'] });
  const [number] = restList;

  return { output: withDryRunReport(ctx, await command.run(ctx, { values, number })) };
};

if (import.meta.main) {
  await runCli(main);
}
