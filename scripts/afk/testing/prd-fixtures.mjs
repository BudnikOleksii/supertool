import { COUNT_STEP } from '../constants.mjs';
import { PRDS_DIR } from '../prds.mjs';

const FAILING_CALL_COUNT = 2;

export const PRD_NAME = '001-recurring';
export const FIRST_STORY_ID = '01-table';
export const SECOND_STORY_ID = '02-screen';

export const PRD_TEXT = [
  '# Recurring transactions',
  '## Problem',
  'A rent is entered by hand.',
  '## Goals',
  'Enter it once.',
  '## Non-goals',
  'Budgets.',
  '## Architecture impact',
  'None.',
].join('\n\n');

export const createStoryText = ({ title = 'Store the rule', dependsOn } = {}) =>
  [
    `# ${title}`,
    ...(dependsOn === undefined ? [] : [`Depends on: ${dependsOn}`]),
    '## Behaviour',
    '1. A rule is stored.',
    '## Acceptance criteria',
    '1. The rule has a test.',
  ].join('\n\n');

export const createPrdFileMap = (overrideMap = {}) => ({
  'prd.md': PRD_TEXT,
  [`stories/${FIRST_STORY_ID}.md`]: createStoryText(),
  [`stories/${SECOND_STORY_ID}.md`]: createStoryText({
    title: 'Show the rules',
    dependsOn: FIRST_STORY_ID,
  }),
  ...overrideMap,
});

export const listPrdFileNames = (fileMap = createPrdFileMap()) =>
  Object.keys(fileMap).map((path) => `${PRDS_DIR}/${PRD_NAME}/${path}`);

// Puts the text of the files at a commit of the fake repository.
export const seedPrdFiles = (gh, { headSha, fileMap = createPrdFileMap() }) => {
  for (const [path, text] of Object.entries(fileMap)) {
    gh.store.fileTextMap.set(`${headSha}:${PRDS_DIR}/${PRD_NAME}/${path}`, text);
  }
};

// GitHub answers the first call, fails once, and works again after that.
export const failSecondIssue = (gh) => {
  const { createIssue } = gh;
  let callCount = 0;

  gh.createIssue = async (issue) => {
    callCount += COUNT_STEP;

    if (callCount === FAILING_CALL_COUNT) {
      throw new Error('network');
    }

    return createIssue(issue);
  };
};
