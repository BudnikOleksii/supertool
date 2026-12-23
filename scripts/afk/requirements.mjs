import { createHash } from 'node:crypto';

import { createRefusal, createUsageError } from './cli.mjs';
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

const STORY_BRANCH_PATTERN = /^TOOLS-([1-9][0-9]*)\/./;
const HEADING_PATTERN = /^(#{1,6})\s+(.+?)\s*#*\s*$/;
const SECTION_LEVEL = 2;
const FENCE_PATTERN = /^\s*(?:```|~~~)/;
const TOP_LEVEL_ITEM_PATTERN = /^(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?(.*)$/;
const CHECKBOX_PATTERN = /^(\s*[-*+]\s+)\[[ xX]\]/gm;
const TRAILING_SPACE_PATTERN = /[^\S\n]+$/gm;
const INDENT_PATTERN = /^\s/;
const VERSION_LENGTH = 12;
const DEVIATION_ITEM_PATTERN = /^[AB][1-9][0-9]*$/;

const SECTION_PATTERN_BY_KIND = {
  [ITEM_KIND.BEHAVIOUR]: /^behaviou?rs?\b/i,
  [ITEM_KIND.ACCEPTANCE]: /^acceptance criteria\b/i,
};

export const getItemKind = (id) => id.charAt(0);

export const parseStoryBranch = (ref) => {
  const match = STORY_BRANCH_PATTERN.exec(ref ?? '');

  return match === null ? null : Number(match[1]);
};

const normalizeText = (text) =>
  (text ?? '').replaceAll('\r\n', '\n').replace(TRAILING_SPACE_PATTERN, '').trim();

// A requirement is one top-level list item of the section; indented lines and lines right below it
// belong to it. Fenced blocks are examples, not requirements.
const parseSectionItemList = (body, sectionPattern) => {
  const textList = [];
  let isInSection = false;
  let isInFence = false;
  let isItemOpen = false;
  let isAfterBlank = false;

  for (const line of normalizeText(body).split('\n')) {
    if (FENCE_PATTERN.test(line)) {
      isInFence = !isInFence;
      continue;
    }

    if (isInFence) {
      continue;
    }

    const heading = HEADING_PATTERN.exec(line);

    if (heading !== null) {
      isItemOpen = false;

      if (heading[1].length <= SECTION_LEVEL) {
        isInSection = heading[1].length === SECTION_LEVEL && sectionPattern.test(heading[2]);
      }

      continue;
    }

    if (!isInSection) {
      continue;
    }

    if (line === '') {
      isAfterBlank = true;
      continue;
    }

    const item = TOP_LEVEL_ITEM_PATTERN.exec(line);

    if (item !== null) {
      textList.push(item[1].trim());
      isItemOpen = true;
    } else if (isItemOpen && (!isAfterBlank || INDENT_PATTERN.test(line))) {
      textList.push(`${textList.pop()} ${line.trim()}`);
    } else {
      isItemOpen = false;
    }

    isAfterBlank = false;
  }

  return textList.filter((text) => text !== '');
};

export const parseStoryItemList = (body) =>
  Object.entries(SECTION_PATTERN_BY_KIND).flatMap(([kind, sectionPattern]) =>
    parseSectionItemList(body, sectionPattern).map((text, index) => ({
      id: `${kind}${index + 1}`,
      text,
    })),
  );

const hashText = (text) => createHash('sha256').update(text).digest('hex').slice(0, VERSION_LENGTH);

// An id is only a position in the list. The hash of the item keeps a deviation from passing to
// another requirement when the owner inserts or rewords one.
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
      normalizeText(body).replace(CHECKBOX_PATTERN, '$1[ ]'),
      ownerItemList.map(({ commentId, text }) => [commentId, text]),
      deviationList.map(({ commentId, item, text }) => [commentId, item, text]),
    ]),
  );

export const buildRequirements = ({ issue, commentList, humanList }) => {
  const storyItemList = parseStoryItemList(issue.body);
  const ownerItemList = listHumanCommentList(commentList, humanList).map((comment, index) => ({
    id: `${ITEM_KIND.OWNER_COMMENT}${index + 1}`,
    text: normalizeText(comment.body),
    commentId: comment.id,
  }));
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

export const readStoryRequirements = async ({ gh, config }, { number }) => {
  const issue = await readIssueOrNull(gh, number);

  if (issue === null || !checkIsStoryIssue(issue, config)) {
    return null;
  }

  return buildRequirements({
    issue,
    commentList: await gh.listComments(number),
    humanList: config.humans,
  });
};

// The branch names the story, as it does for the runner: `null` for every other pull request.
export const readPullRequirements = async (ctx, { pull }) => {
  const number = parseStoryBranch(pull.head.ref);

  return number === null ? null : readStoryRequirements(ctx, { number });
};

// `issue: null` is a branch that names an issue GitHub does not find, so its labels are unknown.
export const readPullStory = async ({ gh, config }, { pull }) => {
  const number = parseStoryBranch(pull.head.ref);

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
