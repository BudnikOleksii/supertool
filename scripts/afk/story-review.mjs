import { EMPTY_LENGTH } from '../ops/changed-areas.mjs';
import { createUsageError } from './cli.mjs';
import { FIRST_INDEX, FIRST_POSITION, NO_MUST_FIX } from './constants.mjs';
import { getItemKind, ITEM_KIND } from './requirements.mjs';

export const ITEM_STATUS = {
  DONE: 'done',
  PARTIAL: 'partial',
  MISSING: 'missing',
  UNCLEAR: 'unclear',
  DEVIATED: 'deviated',
  NOT_A_REQUIREMENT: 'not-a-requirement',
};

/*
 * Evidence without a line. `CI`: a job decides it, and the `ci` gate reads the job. `DIFF`: only
 * the diff as a whole shows it (nothing changed, nothing was added). `REPORT`: neither the diff nor
 * CI can show it (a visual QA); the reviewer repeats what the team lead reported, unverified.
 */
export const EVIDENCE = {
  CI: 'CI',
  DIFF: 'DIFF',
  REPORT: 'REPORT',
};

export const WAIT_HUMAN = 'human';

const GAP_STATUS_SET = new Set([ITEM_STATUS.PARTIAL, ITEM_STATUS.MISSING, ITEM_STATUS.UNCLEAR]);
const STATUS_LIST = Object.values(ITEM_STATUS);
const EVIDENCE_LIST = Object.values(EVIDENCE);
const NOTED_EVIDENCE_LIST = [EVIDENCE.DIFF, EVIDENCE.REPORT];
const REVIEW_KEY_LIST = ['requirementVersion', 'itemList', 'mustFixList'];
const ITEM_KEY_LIST = ['id', 'status', 'evidenceList', 'testList', 'note', 'amendedBy'];
const MUST_FIX_KEY_LIST = ['title', 'detail', 'location'];
const LOCATION_PATTERN = /^(?<path>[^\s:]+):(?<start>[1-9][0-9]*)(?:-(?<end>[1-9][0-9]*))?$/;
const TEST_PATH_PATTERN = /(?:\.(?:spec|test)|(?:^|\/)(?:e2e|test|tests)\/.*)\.[cm]?[jt]sx?$/;
/*
 * Code a test file can exercise. Anything else (a workflow, a Dockerfile, a JSON config) is only
 * ever run by a CI job.
 */
const TESTABLE_PATH_PATTERN = /\.(?:[cm]?[jt]sx?|s?css|sql|sh)$/;
const RESERVED_HEADING_PATTERN = /^#{1,3}\s+(?:code review|must-fix|story items)\b/im;
const EXCERPT_LENGTH = 140;
const DATA_VERSION = 1;
const BACKTICK_PAIR_SIZE = 2;
const NO_REMAINDER = 0;

const checkIsObject = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const checkIsText = (value) => typeof value === 'string' && value.trim() !== '';
const checkIsTextList = (value) => Array.isArray(value) && value.every(checkIsText);
const checkIsLocation = (evidence) => !EVIDENCE_LIST.includes(evidence);
const checkIsTestLocation = (evidence) => evidence !== EVIDENCE.CI;
const getLocationPath = (location) => location.replace(/:[0-9-]+$/, '');
/*
 * `storyTestPathPattern` matches the stories a CI job runs as tests (T-122); no job runs a story
 * anywhere else.
 */
const createTestPathCheck = (storyTestPathPattern) => (path) =>
  TEST_PATH_PATTERN.test(path) || storyTestPathPattern.test(path);
const listUnknownKeys = (value, keyList) =>
  Object.keys(value).filter((key) => !keyList.includes(key));

export const checkIsBlockingItem = ({ id, status }) =>
  GAP_STATUS_SET.has(status) ||
  (status === ITEM_STATUS.DEVIATED && getItemKind(id) === ITEM_KIND.BEHAVIOUR);

// The final newline ends the last line; it does not start another one.
const countLines = (content) =>
  content === '' ? EMPTY_LENGTH : content.replace(/\n$/, '').split('\n').length;

const parseLocation = (location) => {
  const match = LOCATION_PATTERN.exec(location);

  if (match === null) {
    return null;
  }

  const { path, start, end = start } = match.groups;

  return { path, startLine: Number(start), endLine: Number(end) };
};

const createLocationCheck = ({ sha, readFile }) => {
  const lineCountByPath = new Map();
  const getLineCount = (path) => {
    if (!lineCountByPath.has(path)) {
      const content = readFile({ sha, path });

      lineCountByPath.set(path, content === null ? null : countLines(content));
    }

    return lineCountByPath.get(path);
  };

  return (location) => {
    const parsed = parseLocation(location);

    if (parsed === null) {
      return `"${location}" is not path:line`;
    }

    if (parsed.startLine > parsed.endLine) {
      return `"${location}" starts after its end`;
    }

    const lineCount = getLineCount(parsed.path);

    if (lineCount === null) {
      return `"${parsed.path}" does not exist at the reviewed commit`;
    }

    return parsed.endLine > lineCount
      ? `"${location}" is past the end of the file (${lineCount} lines)`
      : null;
  };
};

const listDoneBehaviourProblems = ({ evidenceList, testList, hasNote }) => {
  const codeList = evidenceList.filter(checkIsLocation);

  if (codeList.length === EMPTY_LENGTH) {
    return ['a done behaviour needs the path:line of the code in evidenceList'];
  }

  if (testList.length === EMPTY_LENGTH) {
    return ['a done behaviour needs the path:line of a test in testList'];
  }

  if (testList.some(checkIsTestLocation)) {
    return [];
  }

  const testableList = codeList.filter((location) =>
    TESTABLE_PATH_PATTERN.test(getLocationPath(location)),
  );

  return [
    ...testableList.map(
      (location) => `"${location}" is code a test can exercise, so CI cannot stand for its test`,
    ),
    ...(hasNote
      ? []
      : ['CI in testList needs a note: the job, and how it fails without the change']),
  ];
};

const listNotARequirementProblems = ({ kind }) =>
  kind === ITEM_KIND.OWNER_COMMENT ? [] : ['not-a-requirement is only for an owner comment (C)'];

const listDeviatedProblems = ({ item, kind, deviationList, hasNote }) => [
  ...(kind === ITEM_KIND.OWNER_COMMENT
    ? ['an owner comment cannot be deviated from; use partial or missing']
    : []),
  ...(deviationList.some((deviation) => deviation.item === item.id && deviation.isCurrent)
    ? []
    : [
        'no kind=deviation comment on the story names this item in its current wording; use partial or missing',
      ]),
  ...(hasNote ? [] : ['deviated needs a note: why the reason holds']),
];

const listGapProblems = ({ item, hasNote }) =>
  hasNote ? [] : [`${item.status} needs a note: what is missing and where you looked`];

const listDoneProblems = ({ kind, evidenceList, testList, hasNote }) => {
  if (kind === ITEM_KIND.BEHAVIOUR) {
    return listDoneBehaviourProblems({ evidenceList, testList, hasNote });
  }

  if (evidenceList.length + testList.length === EMPTY_LENGTH) {
    return [`done needs evidence: path:line, ${EVIDENCE_LIST.join(' or ')}`];
  }

  return hasNote
    ? []
    : NOTED_EVIDENCE_LIST.filter((evidence) => evidenceList.includes(evidence)).map(
        (evidence) => `${evidence} needs a note: what it shows`,
      );
};

const PROBLEM_LISTER_BY_STATUS = {
  [ITEM_STATUS.DONE]: listDoneProblems,
  [ITEM_STATUS.PARTIAL]: listGapProblems,
  [ITEM_STATUS.MISSING]: listGapProblems,
  [ITEM_STATUS.UNCLEAR]: listGapProblems,
  [ITEM_STATUS.DEVIATED]: listDeviatedProblems,
  [ITEM_STATUS.NOT_A_REQUIREMENT]: listNotARequirementProblems,
};

const listStatusProblems = ({ item, evidenceList, testList, deviationList }) => {
  if (!STATUS_LIST.includes(item.status)) {
    return [`status must be one of ${STATUS_LIST.join(', ')}, got "${item.status}"`];
  }

  return PROBLEM_LISTER_BY_STATUS[item.status]({
    item,
    kind: getItemKind(item.id),
    evidenceList,
    testList,
    deviationList,
    hasNote: checkIsText(item.note),
  });
};

const listItemProblems = ({ item, requirements, checkLocation, checkIsTestPath }) => {
  const { evidenceList = [], testList = [] } = item;

  if (!checkIsTextList(evidenceList) || !checkIsTextList(testList)) {
    return ['evidenceList and testList must be lists of strings'];
  }

  const testLocationList = testList.filter(checkIsTestLocation);

  const amendingItem = requirements.itemList.find(({ id }) => id === item.amendedBy);
  const isAmendmentValid =
    item.amendedBy === undefined ||
    (amendingItem !== undefined && getItemKind(amendingItem.id) === ITEM_KIND.OWNER_COMMENT);

  return [
    ...listUnknownKeys(item, ITEM_KEY_LIST).map((key) => `unknown key "${key}"`),
    ...listStatusProblems({
      item,
      evidenceList,
      testList,
      deviationList: requirements.deviationList,
    }),
    ...(item.note === undefined || typeof item.note === 'string' ? [] : ['note must be a string']),
    ...(isAmendmentValid ? [] : [`amendedBy "${item.amendedBy}" is not an owner comment (C)`]),
    ...[...evidenceList.filter(checkIsLocation), ...testLocationList]
      .map(checkLocation)
      .filter((problem) => problem !== null),
    ...testLocationList
      .filter((location) => !checkIsTestPath(getLocationPath(location)))
      .map((location) => `"${location}" in testList is not a test file`),
  ];
};

const listCoverageProblems = ({ itemList, requirements }) => {
  const idList = itemList.map(({ id }) => id);
  const expectedIdList = requirements.itemList.map(({ id }) => id);

  return [
    ...expectedIdList.filter((id) => !idList.includes(id)).map((id) => `${id}: has no status`),
    ...[...new Set(idList)]
      .filter((id) => !expectedIdList.includes(id))
      .map((id) => `${id}: is not an item of story #${requirements.story}`),
    ...[...new Set(idList.filter((id, index) => idList.indexOf(id) !== index))].map(
      (id) => `${id}: has more than one status`,
    ),
  ];
};

const listMustFixProblems = ({ mustFix, index, checkLocation }) => {
  const label = `mustFixList[${index}]`;

  if (!checkIsObject(mustFix)) {
    return [`${label}: must be an object`];
  }

  const locationProblem = mustFix.location === undefined ? null : checkLocation(mustFix.location);

  return [
    ...listUnknownKeys(mustFix, MUST_FIX_KEY_LIST).map((key) => `${label}: unknown key "${key}"`),
    ...(checkIsText(mustFix.title) ? [] : [`${label}: needs a title`]),
    ...(checkIsText(mustFix.detail) ? [] : [`${label}: needs a detail`]),
    ...(locationProblem === null ? [] : [`${label}: ${locationProblem}`]),
  ];
};

const assertNoProblems = (problemList) => {
  if (problemList.length > EMPTY_LENGTH) {
    throw createUsageError(`the review file is not valid:\n- ${problemList.join('\n- ')}`);
  }
};

const assertReviewShape = (review) => {
  if (
    !checkIsObject(review) ||
    !Array.isArray(review.itemList) ||
    !Array.isArray(review.mustFixList) ||
    !review.itemList.every((item) => checkIsObject(item) && checkIsText(item.id))
  ) {
    throw createUsageError(
      'the review file must be a JSON object { requirementVersion, itemList: [{ id, status, … }], mustFixList: [] }',
    );
  }

  assertNoProblems(listUnknownKeys(review, REVIEW_KEY_LIST).map((key) => `unknown key "${key}"`));
};

/*
 * The model gives each item a status with its evidence; whether the list is complete, how many
 * must-fix findings there are and what the verdict is are computed here.
 */
export const evaluateStoryReview = ({
  review,
  requirements,
  sha,
  readFile,
  storyTestPathPattern,
}) => {
  assertReviewShape(review);

  const checkLocation = createLocationCheck({ sha, readFile });
  const checkIsTestPath = createTestPathCheck(storyTestPathPattern);
  const knownIdSet = new Set(requirements.itemList.map(({ id }) => id));

  assertNoProblems([
    ...listCoverageProblems({ itemList: review.itemList, requirements }),
    ...review.itemList
      .filter(({ id }) => knownIdSet.has(id))
      .flatMap((item) =>
        listItemProblems({ item, requirements, checkLocation, checkIsTestPath }).map(
          (problem) => `${item.id}: ${problem}`,
        ),
      ),
    ...review.mustFixList.flatMap((mustFix, index) =>
      listMustFixProblems({ mustFix, index, checkLocation }),
    ),
  ]);

  const itemById = new Map(review.itemList.map((item) => [item.id, item]));
  const itemList = requirements.itemList.map(({ id, text }) => ({
    evidenceList: [],
    testList: [],
    ...itemById.get(id),
    text,
  }));
  const blockingList = itemList.filter(checkIsBlockingItem);
  const mustFixCount = blockingList.length + review.mustFixList.length;

  return {
    itemList,
    blockingList,
    mustFixList: review.mustFixList,
    mustFixCount,
    isPass: mustFixCount === NO_MUST_FIX,
    // Only the owner can settle these: a fix round would spend money and change nothing.
    waitsOnHuman:
      review.mustFixList.length === EMPTY_LENGTH &&
      blockingList.length > EMPTY_LENGTH &&
      blockingList.every(({ status }) => status === ITEM_STATUS.DEVIATED),
  };
};

// Only line breaks are folded: a double space inside the text can be the very defect it reports.
const toOneLine = (text) => text.replace(/\s*[\r\n]\s*/g, ' ').trim();
const toCell = (text) => toOneLine(text).replaceAll('|', String.raw`\|`);

const toExcerpt = (text) => {
  const line = toOneLine(text);

  if (line.length <= EXCERPT_LENGTH) {
    return line;
  }

  const excerpt = `${line.slice(FIRST_INDEX, EXCERPT_LENGTH).trimEnd()}…`;

  // A cut inside `code` is closed again: an open backtick would break the row, and an
  // `@decorator` outside code would notify a GitHub user.
  const hasOpenBacktick = excerpt.split('`').length % BACKTICK_PAIR_SIZE === NO_REMAINDER;

  return hasOpenBacktick ? `${excerpt}\`` : excerpt;
};

const formatLocation = (evidence) => (checkIsLocation(evidence) ? `\`${evidence}\`` : evidence);

const formatEvidence = ({ evidenceList, testList }) =>
  [
    evidenceList.map(formatLocation).join(', '),
    testList.length === EMPTY_LENGTH ? '' : `test ${testList.map(formatLocation).join(', ')}`,
  ]
    .filter((part) => part !== '')
    .join('; ');

const formatItemRow = (item) =>
  `| \`${item.id}\` ${toCell(toExcerpt(item.text))} | \`${item.status}\` | ${toCell(formatEvidence(item))} | ${toCell(
    [item.amendedBy === undefined ? '' : `Amended by \`${item.amendedBy}\`.`, item.note ?? '']
      .filter((part) => part !== '')
      .join(' '),
  )} |`;

const formatStatusSummary = (itemList) =>
  STATUS_LIST.map((status) => [status, itemList.filter((item) => item.status === status).length])
    .filter(([, count]) => count > EMPTY_LENGTH)
    .map(([status, count]) => `${count} \`${status}\``)
    .join(', ');

const formatMustFixList = ({ blockingList, mustFixList }) => {
  const lineList = [
    ...blockingList.map(
      (item) => `**\`${item.id}\` is ${item.status}: ${toExcerpt(item.text)}** ${item.note.trim()}`,
    ),
    ...mustFixList.map(
      ({ location, title, detail }) =>
        `**${location === undefined ? '' : `\`${location}\`: `}${title.trim()}** ${detail.trim()}`,
    ),
  ];

  return lineList.length === EMPTY_LENGTH
    ? 'None.'
    : lineList.map((line, index) => `${index + FIRST_POSITION}. ${line}`).join('\n');
};

/*
 * Hidden in the comment for a later reader (a review app). `<` and `>` are escaped, so no text
 * inside can end the HTML comment.
 */
const formatData = ({ requirements, evaluation }) => {
  const data = {
    version: DATA_VERSION,
    story: requirements.story,
    requirementVersion: requirements.version,
    itemList: evaluation.itemList.map((item) => ({ ...item, text: toExcerpt(item.text) })),
    mustFixList: evaluation.mustFixList,
  };

  return `<!-- afk-data:${JSON.stringify(data)
    .replaceAll('<', String.raw`\u003c`)
    .replaceAll('>', String.raw`\u003e`)} -->`;
};

export const assertStoryBody = (body) => {
  if (RESERVED_HEADING_PATTERN.test(body)) {
    throw createUsageError(
      'the body of a story review must not hold the headings "Code review", "Must-fix" or "Story items": the script writes them from the review file',
    );
  }
};

export const renderStoryReview = ({ body, requirements, evaluation }) =>
  [
    `## Code review: ${evaluation.isPass ? 'pass' : 'changes requested'}`,
    `Story #${requirements.story}: ${evaluation.itemList.length} items, ${formatStatusSummary(evaluation.itemList)}. Requirements version \`${requirements.version}\`.`,
    ...(evaluation.waitsOnHuman
      ? [
          `**Waits on the owner.** The only open point is a deviation from the agreed behaviour. A comment on #${requirements.story} or on this pull request that accepts it, or an edit of the story, starts a new review.`,
        ]
      : []),
    `### Must-fix (${evaluation.mustFixCount})`,
    formatMustFixList(evaluation),
    '### Story items',
    [
      '| Item | Status | Evidence | Note |',
      '|---|---|---|---|',
      ...evaluation.itemList.map(formatItemRow),
    ].join('\n'),
    body.trim(),
    formatData({ requirements, evaluation }),
  ].join('\n\n');
