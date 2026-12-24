import { createHash } from 'node:crypto';

import { createRefusal, createUsageError } from './cli.mjs';
import { FIRST_INDEX, FIRST_POSITION } from './constants.mjs';
import { GhError } from './gh.mjs';
import { checkHasLabelKey } from './labels.mjs';
import { listAgentCommentList, listHumanCommentList, stripMarker } from './markers.mjs';

export const ITEM_KIND = {
  BEHAVIOUR: 'B',
  ACCEPTANCE: 'A',
  OWNER_COMMENT: 'C',
};

export const DEVIATION_KIND = 'deviation';

export const REQUIREMENT_REASON = {
  NO_CRITERIA: 'story-without-criteria',
  CHANGED: 'requirements-changed',
  NOT_A_STORY: 'not-a-story',
};

const STORY_BRANCH_REST_PATTERN = /^(?<number>[1-9][0-9]*)\/./;
const HEADING_PATTERN = /^(?<marks>#{1,6})\s+(?<title>.+?)\s*#*\s*$/;
const SECTION_LEVEL = 2;
const FENCE_PATTERN = /^\s*(?:```|~~~)/;
const TOP_LEVEL_ITEM_PATTERN = /^(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?(?<text>.*)$/;
const CHECKBOX_PATTERN = /^(?<bullet>\s*[-*+]\s+)\[[ xX]\]/gm;
const TRAILING_SPACE_PATTERN = /[^\S\n]+$/gm;
const INDENT_PATTERN = /^\s/;
const VERSION_LENGTH = 12;
const PENDING_REVIEW_STATE = 'PENDING';
const DEVIATION_ITEM_PATTERN = /^[AB][1-9][0-9]*$/;

const SECTION_PATTERN_BY_KIND = {
  [ITEM_KIND.BEHAVIOUR]: /^behaviou?rs?\b/i,
  [ITEM_KIND.ACCEPTANCE]: /^acceptance criteria\b/i,
};

export const getItemKind = (id) => id.charAt(FIRST_INDEX);

export const getStoryBranchPrefix = (config, number) => `${config.project.branchPrefix}${number}/`;

// The prefix is compared as text, never as a pattern: `A.B-` takes no `AxB-1/…` branch.
export const parseStoryBranch = (ref, config) => {
  const { branchPrefix } = config.project;

  if (ref?.startsWith(branchPrefix) !== true) {
    return null;
  }

  const match = STORY_BRANCH_REST_PATTERN.exec(ref.slice(branchPrefix.length));

  return match === null ? null : Number(match.groups.number);
};

const normalizeText = (text) =>
  (text ?? '').replaceAll('\r\n', '\n').replace(TRAILING_SPACE_PATTERN, '').trim();

const listUnfencedLineList = (text) => {
  let isInFence = false;

  return text.split('\n').filter((line) => {
    const isFence = FENCE_PATTERN.test(line);

    if (isFence) {
      isInFence = !isInFence;
    }

    return !isFence && !isInFence;
  });
};

const createSectionReader = (sectionPattern) => {
  const textList = [];
  let isInSection = false;
  let isItemOpen = false;
  let isAfterBlank = false;

  const readHeading = ({ marks, title }) => {
    isItemOpen = false;

    if (marks.length <= SECTION_LEVEL) {
      isInSection = marks.length === SECTION_LEVEL && sectionPattern.test(title);
    }
  };

  const readTextLine = (line) => {
    const item = TOP_LEVEL_ITEM_PATTERN.exec(line);

    if (item !== null) {
      textList.push(item.groups.text.trim());
      isItemOpen = true;
    } else if (isItemOpen && (!isAfterBlank || INDENT_PATTERN.test(line))) {
      textList.push(`${textList.pop()} ${line.trim()}`);
    } else {
      isItemOpen = false;
    }
  };

  const readLine = (line) => {
    const heading = HEADING_PATTERN.exec(line);

    if (heading !== null) {
      readHeading(heading.groups);
    } else if (isInSection) {
      if (line !== '') {
        readTextLine(line);
      }

      isAfterBlank = line === '';
    }
  };

  return { readLine, textList };
};

/*
 * A requirement is one top-level list item of the section; indented lines and lines right below it
 * belong to it. Fenced blocks are examples, not requirements.
 */
const parseSectionItemList = (body, sectionPattern) => {
  const { readLine, textList } = createSectionReader(sectionPattern);

  for (const line of listUnfencedLineList(normalizeText(body))) {
    readLine(line);
  }

  return textList.filter((text) => text !== '');
};

export const parseStoryItemList = (body) =>
  Object.entries(SECTION_PATTERN_BY_KIND).flatMap(([kind, sectionPattern]) =>
    parseSectionItemList(body, sectionPattern).map((text, index) => ({
      id: `${kind}${index + FIRST_POSITION}`,
      text,
    })),
  );

const hashText = (text) =>
  createHash('sha256').update(text).digest('hex').slice(FIRST_INDEX, VERSION_LENGTH);

/*
 * An id is only a position in the list. The hash of the item keeps a deviation from passing to
 * another requirement when the owner inserts or rewords one.
 */
export const buildDeviationMarker = ({ marker, itemList }) => ({
  ...marker,
  of: hashText(itemList.find(({ id }) => id === marker.item).text),
});

const checkIsCurrentDeviation = ({ marker, itemList }) =>
  itemList.some(({ id, text }) => id === marker.item && hashText(text) === marker.of);

const buildVersion = ({ body, ownerItemList, deviationList }) =>
  hashText(
    JSON.stringify([
      // A ticked checkbox is progress, not a change of the requirement.
      normalizeText(body).replace(CHECKBOX_PATTERN, '$<bullet>[ ]'),
      ownerItemList.map(({ commentId, text }) => [commentId, text]),
      deviationList.map(({ commentId, item, text }) => [commentId, item, text]),
    ]),
  );

/*
 * `pullCommentList` holds the comments on the pull request of the story: the owner's count like the
 * ones on the issue, in one order of time (T-127). Deviations stay on the issue.
 */
export const buildRequirements = ({ issue, commentList, pullCommentList = [], humanList }) => {
  const storyItemList = parseStoryItemList(issue.body);
  const ownerItemList = listHumanCommentList([...commentList, ...pullCommentList], humanList).map(
    (comment, index) => ({
      id: `${ITEM_KIND.OWNER_COMMENT}${index + FIRST_POSITION}`,
      text: normalizeText(comment.body),
      commentId: comment.id,
    }),
  );
  const deviationList = listAgentCommentList(commentList, humanList)
    .filter(({ marker }) => marker.kind === DEVIATION_KIND)
    .map(({ comment, marker }) => ({
      commentId: comment.id,
      item: marker.item ?? null,
      isCurrent: checkIsCurrentDeviation({ marker, itemList: storyItemList }),
      text: normalizeText(stripMarker(comment.body)),
    }));

  return {
    story: issue.number,
    version: buildVersion({ body: issue.body, ownerItemList, deviationList }),
    hasCriteria: storyItemList.some(({ id }) => getItemKind(id) === ITEM_KIND.ACCEPTANCE),
    itemList: [...storyItemList, ...ownerItemList],
    deviationList,
  };
};

const readIssueOrNull = async (gh, number) => {
  try {
    return await gh.getIssue(number);
  } catch (error) {
    if (error instanceof GhError && error.isNotFound) {
      return null;
    }

    throw error;
  }
};

const checkIsStoryIssue = (issue, config) =>
  issue.pull_request === undefined && checkHasLabelKey(issue, config, 'story');

const listStoryPullNumberList = async ({ gh, config }, number) => {
  const pullList = await gh.listOpenPulls();

  return pullList
    .filter(
      ({ head, base }) =>
        parseStoryBranch(head.ref, config) === number &&
        head.repo?.full_name === base.repo?.full_name,
    )
    .map((pull) => pull.number);
};

/*
 * The summary of a review is a comment to the human who wrote it, but GitHub keeps it apart. The
 * line comments of a review are threads, which have their own gate (T-78).
 */
const convertReviewToComment = ({ id, user, body, submitted_at: createdAt }) => ({
  id,
  user,
  body,
  created_at: createdAt,
});

const listPullCommentList = async (gh, number) => {
  const commentList = await gh.listComments(number);
  const reviewList = await gh.listReviews(number);

  return [
    ...commentList,
    ...reviewList
      .filter(({ body, state }) => state !== PENDING_REVIEW_STATE && normalizeText(body) !== '')
      .map(convertReviewToComment),
  ];
};

/*
 * `pullNumberList` names the pull request the caller asks about, open or merged. Without it the open
 * one of the story is looked up, so while the story has one open pull request, both ways give the
 * same items and the same version.
 */
export const readStoryRequirements = async ({ gh, config }, { number, pullNumberList }) => {
  const issue = await readIssueOrNull(gh, number);

  if (issue === null || !checkIsStoryIssue(issue, config)) {
    return null;
  }

  const pullCommentList = [];

  for (const pullNumber of pullNumberList ??
    (await listStoryPullNumberList({ gh, config }, number))) {
    pullCommentList.push(...(await listPullCommentList(gh, pullNumber)));
  }

  return buildRequirements({
    issue,
    commentList: await gh.listComments(number),
    pullCommentList,
    humanList: config.humans,
  });
};

/*
 * The branch names the story, as it does for the runner: `null` for every other pull request.
 * `isReplay`: the review of an older commit. The comments on the pull request are newer than it and
 * can name the very defect the replay has to find, so they are left out.
 */
export const readPullRequirements = async (ctx, { pull, isReplay = false }) => {
  const number = parseStoryBranch(pull.head.ref, ctx.config);

  return number === null
    ? null
    : readStoryRequirements(ctx, { number, pullNumberList: isReplay ? [] : [pull.number] });
};

// `issue: null` is a branch that names an issue GitHub does not find, so its labels are unknown.
export const readPullStory = async ({ gh, config }, { pull }) => {
  const number = parseStoryBranch(pull.head.ref, config);

  if (number === null) {
    return null;
  }

  const issue = await readIssueOrNull(gh, number);

  return issue === null || checkIsStoryIssue(issue, config) ? { number, issue } : null;
};

export const checkIsCurrentVerdict = ({ marker, headSha, requirements }) =>
  marker.sha === headSha && (requirements === null || marker.req === requirements.version);

export const assertHasCriteria = (requirements) => {
  if (!requirements.hasCriteria) {
    throw createRefusal(
      REQUIREMENT_REASON.NO_CRITERIA,
      `story #${requirements.story} has no list under "## Acceptance criteria"; without requirements there is no verdict`,
      { story: requirements.story },
    );
  }
};

export const prepareDeviation = async (ctx, { number, marker }) => {
  if (!DEVIATION_ITEM_PATTERN.test(marker.item ?? '')) {
    throw createUsageError(
      `kind=deviation needs --set item=<B or A id of the story, for example A2>, got "${marker.item}"`,
    );
  }

  const requirements = await readStoryRequirements(ctx, { number });

  if (requirements === null) {
    throw createRefusal(REQUIREMENT_REASON.NOT_A_STORY, `#${number} is not a story issue`);
  }

  if (!requirements.itemList.some(({ id }) => id === marker.item)) {
    throw createUsageError(
      `story #${number} has no item ${marker.item}; it has ${requirements.itemList.map(({ id }) => id).join(', ')}`,
    );
  }

  return buildDeviationMarker({ marker, itemList: requirements.itemList });
};
