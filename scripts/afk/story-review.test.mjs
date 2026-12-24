import { readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

import { loadConfig, REPO_ROOT } from './config.mjs';
import { convertGlobToRegExp } from './gates.mjs';
import { buildRequirements } from './requirements.mjs';
import { assertStoryBody, evaluateStoryReview, renderStoryReview } from './story-review.mjs';
import {
  createDeviationMarker,
  createFakeGit,
  OWNER_LOGIN,
  STORY_BODY,
  withMarker,
} from './testing/fixtures.mjs';

const SHA = 'e'.repeat(40);
const CODE = 'apps/api/src/guard.ts:2';
const TEST = 'apps/api/src/guard.spec.ts:3-4';
const WORKFLOW = '.github/workflows/ci.yml:1';
const MIGRATION = 'apps/api/src/database/migrations/0007_add.sql:1';
const SHELL_SCRIPT = 'scripts/ops/backup.sh:1';
const STORY = 'apps/storybook/src/stories/Button.stories.tsx:1-2';
const STORY_OUTSIDE_STORYBOOK = 'packages/shared/ui/src/button/Button.stories.tsx:1';
const FILE_MAP = {
  'apps/api/src/guard.ts': 'one\ntwo\nthree\n',
  'apps/api/src/guard.spec.ts': 'one\ntwo\nthree\nfour',
  'apps/e2e/AGENTS.md': 'one\n',
  '.github/workflows/ci.yml': 'jobs:\n',
  'apps/api/src/database/migrations/0007_add.sql': 'select 1;\n',
  'scripts/ops/backup.sh': 'exit 0\n',
  'apps/storybook/src/stories/Button.stories.tsx': 'one\ntwo\n',
  'packages/shared/ui/src/button/Button.stories.tsx': 'one\n',
};
const STORYBOOK_CONFIG_DIR = 'apps/storybook/.storybook';
const { storyTestPattern } = loadConfig().project;
const { readFile } = createFakeGit(FILE_MAP);

const createComment = (id, body) => ({
  id,
  body,
  user: { login: OWNER_LOGIN },
  created_at: '2026-12-20T10:00:00.000Z',
});

const createDeviation = (id, item) =>
  createComment(id, withMarker(createDeviationMarker(item), 'why'));

const createRequirements = (commentList = []) =>
  buildRequirements({
    issue: { number: 12, body: STORY_BODY },
    commentList,
    humanList: [OWNER_LOGIN],
  });

const DONE_ITEM_LIST = [
  { id: 'B1', status: 'done', evidenceList: [CODE], testList: [TEST] },
  { id: 'B2', status: 'done', evidenceList: [CODE], testList: [TEST] },
  { id: 'A1', status: 'done', testList: [TEST] },
  { id: 'A2', status: 'done', evidenceList: ['CI'] },
];

const withItem = (item) =>
  DONE_ITEM_LIST.some(({ id }) => id === item.id)
    ? DONE_ITEM_LIST.map((candidate) => (candidate.id === item.id ? item : candidate))
    : [...DONE_ITEM_LIST, item];

const evaluate = ({
  itemList = DONE_ITEM_LIST,
  mustFixList = [],
  requirements = createRequirements(),
  storyTestPathPattern = convertGlobToRegExp(storyTestPattern),
} = {}) =>
  evaluateStoryReview({
    review: { requirementVersion: requirements.version, itemList, mustFixList },
    requirements,
    sha: SHA,
    readFile,
    storyTestPathPattern,
  });

describe('evaluateStoryReview: verdict', () => {
  it('passes when every item is done and there is no finding', () => {
    expect(evaluate()).toMatchObject({ isPass: true, mustFixCount: 0, waitsOnHuman: false });
  });

  it.each(['partial', 'missing', 'unclear'])('blocks on an item that is %s', (status) => {
    for (const id of ['B1', 'A1']) {
      expect(
        evaluate({ itemList: withItem({ id, status, note: 'no test of the 400' }) }),
      ).toMatchObject({ isPass: false, mustFixCount: 1, waitsOnHuman: false });
    }
  });

  it('counts the blocking items and the must-fix findings together', () => {
    const evaluation = evaluate({
      itemList: withItem({ id: 'A1', status: 'missing', note: 'no test found' }),
      mustFixList: [{ location: CODE, title: 'A secret', detail: 'Remove it.' }],
    });

    expect(evaluation).toMatchObject({ isPass: false, mustFixCount: 2 });
  });

  it('does not block on a recorded deviation from an acceptance criterion', () => {
    expect(
      evaluate({
        requirements: createRequirements([createDeviation(1, 'A1')]),
        itemList: withItem({ id: 'A1', status: 'deviated', note: 'main already holds B2' }),
      }),
    ).toMatchObject({ isPass: true, mustFixCount: 0 });
  });

  it('waits on the owner when only a deviation from a behaviour is left', () => {
    const requirements = createRequirements([createDeviation(1, 'B2')]);
    const itemList = withItem({ id: 'B2', status: 'deviated', note: 'guards the sign' });

    expect(evaluate({ requirements, itemList })).toMatchObject({
      isPass: false,
      mustFixCount: 1,
      waitsOnHuman: true,
    });
    expect(
      evaluate({ requirements, itemList, mustFixList: [{ title: 'A leak', detail: 'Fix it.' }] }),
    ).toMatchObject({ mustFixCount: 2, waitsOnHuman: false });
  });

  it('takes a CI job as the test of a behaviour that lives in configuration', () => {
    const item = {
      id: 'B1',
      status: 'done',
      evidenceList: [WORKFLOW],
      testList: ['CI'],
      note: 'the build job installs with this step and fails without it',
    };

    expect(evaluate({ itemList: withItem(item) })).toMatchObject({ isPass: true });
  });

  it('takes a story of the Storybook app as a test: the storybook job runs it', () => {
    const itemList = withItem({ ...DONE_ITEM_LIST[0], testList: [STORY] });

    expect(evaluate({ itemList })).toMatchObject({ isPass: true });
  });

  it('knows the stories by the glob that Storybook runs', () => {
    const storybookConfig = readFileSync(join(REPO_ROOT, STORYBOOK_CONFIG_DIR, 'main.ts'), 'utf8');

    expect(storybookConfig).toContain(
      `stories: ['${relative(STORYBOOK_CONFIG_DIR, storyTestPattern)}'],`,
    );
  });

  it('takes an item amended by an owner comment, and a comment that asks for nothing', () => {
    expect(
      evaluate({
        requirements: createRequirements([createComment(1, 'Guard the amount too.')]),
        itemList: [
          ...withItem({ ...DONE_ITEM_LIST[1], amendedBy: 'C1' }),
          { id: 'C1', status: 'not-a-requirement' },
        ],
      }),
    ).toMatchObject({ isPass: true });
  });
});

describe('evaluateStoryReview: deviations', () => {
  it('refuses a deviation without a note', () => {
    expect(() =>
      evaluate({
        requirements: createRequirements([createDeviation(1, 'A1')]),
        itemList: withItem({ id: 'A1', status: 'deviated' }),
      }),
    ).toThrow('A1: deviated needs a note');
  });

  it('refuses a deviation from an owner comment', () => {
    expect(() =>
      evaluate({
        requirements: createRequirements([createComment(1, 'Guard the amount too.')]),
        itemList: withItem({ id: 'C1', status: 'deviated', note: 'too much work' }),
      }),
    ).toThrow('C1: an owner comment cannot be deviated from');
  });

  it('refuses a deviation recorded for another wording of the item', () => {
    const requirements = buildRequirements({
      issue: {
        number: 12,
        body: STORY_BODY.replace('- [ ] Each', '- [ ] A new criterion.\n- [ ] Each'),
      },
      commentList: [createDeviation(1, 'A1')],
      humanList: [OWNER_LOGIN],
    });

    expect(() =>
      evaluate({
        requirements,
        itemList: [
          ...withItem({ id: 'A1', status: 'deviated', note: 'main already holds B2' }),
          { id: 'A3', status: 'done', evidenceList: ['CI'] },
        ],
      }),
    ).toThrow('A1: no kind=deviation comment on the story names this item');
  });
});

describe('evaluateStoryReview: refusals', () => {
  it('names a list that is null instead of failing on it', () => {
    expect(() =>
      evaluate({ itemList: withItem({ ...DONE_ITEM_LIST[0], testList: null }) }),
    ).toThrow('B1: evidenceList and testList must be lists of strings');
  });

  it.each([
    ['an item without a status', DONE_ITEM_LIST.slice(1), 'B1: has no status'],
    [
      'an item the story does not have',
      [...DONE_ITEM_LIST, { id: 'A9', status: 'done', evidenceList: ['CI'] }],
      'A9: is not an item of story #12',
    ],
    [
      'an item with two statuses',
      [...DONE_ITEM_LIST, DONE_ITEM_LIST[0]],
      'B1: has more than one status',
    ],
    ['an unknown status', withItem({ id: 'A1', status: 'ok' }), 'A1: status must be one of'],
    ['a gap without a note', withItem({ id: 'A1', status: 'unclear' }), 'A1: unclear needs a note'],
    [
      'a done behaviour without a test',
      withItem({ id: 'B1', status: 'done', evidenceList: [CODE] }),
      'B1: a done behaviour needs the path:line of a test',
    ],
    [
      'a done behaviour that only CI vouches for',
      withItem({ id: 'B1', status: 'done', evidenceList: ['CI'], testList: [TEST] }),
      'B1: a done behaviour needs the path:line of the code',
    ],
    [
      'a CI job as the test of code a test can exercise',
      withItem({
        id: 'B1',
        status: 'done',
        evidenceList: [WORKFLOW, CODE],
        testList: ['CI'],
        note: 'the test job is green',
      }),
      `B1: "${CODE}" is code a test can exercise, so CI cannot stand for its test`,
    ],
    ...[MIGRATION, SHELL_SCRIPT].map((location) => [
      `a CI job as the test of ${location}`,
      withItem({
        id: 'B1',
        status: 'done',
        evidenceList: [location],
        testList: ['CI'],
        note: 'the test job is green',
      }),
      `B1: "${location}" is code a test can exercise, so CI cannot stand for its test`,
    ]),
    [
      'a story that no job runs as a test',
      withItem({ ...DONE_ITEM_LIST[0], testList: [STORY_OUTSIDE_STORYBOOK] }),
      `B1: "${STORY_OUTSIDE_STORYBOOK}" in testList is not a test file`,
    ],
    [
      'a CI job as the test of a behaviour without a note',
      withItem({ id: 'B1', status: 'done', evidenceList: [WORKFLOW], testList: ['CI'] }),
      'B1: CI in testList needs a note',
    ],
    [
      'the whole diff as the test of a behaviour',
      withItem({
        id: 'B1',
        status: 'done',
        evidenceList: [WORKFLOW],
        testList: ['DIFF'],
        note: 'nothing else changed',
      }),
      'B1: "DIFF" is not path:line',
    ],
    [
      'a done criterion without evidence',
      withItem({ id: 'A1', status: 'done' }),
      'A1: done needs evidence',
    ],
    [
      'the whole diff as evidence without a note',
      withItem({ id: 'A1', status: 'done', evidenceList: ['DIFF'] }),
      'A1: DIFF needs a note',
    ],
    [
      'a report as evidence without a note',
      withItem({ id: 'A1', status: 'done', evidenceList: ['REPORT'] }),
      'A1: REPORT needs a note',
    ],
    [
      'a file that does not exist',
      withItem({ id: 'A1', status: 'done', evidenceList: ['apps/api/src/gone.ts:1'] }),
      'A1: "apps/api/src/gone.ts" does not exist at the reviewed commit',
    ],
    [
      'a line past the end of the file',
      withItem({ id: 'A1', status: 'done', evidenceList: ['apps/api/src/guard.ts:4'] }),
      'A1: "apps/api/src/guard.ts:4" is past the end of the file (3 lines)',
    ],
    [
      'a range that starts after its end',
      withItem({ id: 'A1', status: 'done', evidenceList: ['apps/api/src/guard.ts:900-2'] }),
      'A1: "apps/api/src/guard.ts:900-2" starts after its end',
    ],
    [
      'a document in a test folder as a test',
      withItem({ ...DONE_ITEM_LIST[0], testList: ['apps/e2e/AGENTS.md:1'] }),
      'B1: "apps/e2e/AGENTS.md:1" in testList is not a test file',
    ],
    [
      'evidence without a line',
      withItem({ id: 'A1', status: 'done', evidenceList: ['apps/api/src/guard.ts'] }),
      'A1: "apps/api/src/guard.ts" is not path:line',
    ],
    [
      'a test that is not a test file',
      withItem({ ...DONE_ITEM_LIST[0], testList: [CODE] }),
      `B1: "${CODE}" in testList is not a test file`,
    ],
    [
      'a deviation nobody recorded',
      withItem({ id: 'A1', status: 'deviated', note: 'fine' }),
      'A1: no kind=deviation comment on the story names this item',
    ],
    [
      'a criterion declared not a requirement',
      withItem({ id: 'A1', status: 'not-a-requirement' }),
      'A1: not-a-requirement is only for an owner comment (C)',
    ],
    [
      'an amendment by something that is not an owner comment',
      withItem({ ...DONE_ITEM_LIST[0], amendedBy: 'A1' }),
      'B1: amendedBy "A1" is not an owner comment (C)',
    ],
  ])('refuses %s', (_name, itemList, message) => {
    expect(() => evaluate({ itemList })).toThrow(message);
  });

  it('names every problem at once', () => {
    const run = () =>
      evaluate({
        itemList: withItem({ id: 'A1', status: 'done' }).slice(1),
        mustFixList: [{ title: '', detail: 'x', location: 'nowhere' }],
      });

    expect(run).toThrow('B1: has no status');
    expect(run).toThrow('A1: done needs evidence');
    expect(run).toThrow('mustFixList[0]: needs a title');
    expect(run).toThrow('mustFixList[0]: "nowhere" is not path:line');
  });

  it.each([[null], [[]], [{ itemList: [] }], [{ itemList: [1], mustFixList: [] }]])(
    'refuses the shape %j',
    (review) => {
      expect(() =>
        evaluateStoryReview({ review, requirements: createRequirements(), sha: SHA, readFile }),
      ).toThrow('the review file must be a JSON object');
    },
  );

  it('refuses a verdict the model tries to write itself', () => {
    expect(() =>
      evaluateStoryReview({
        review: { verdict: 'pass', itemList: DONE_ITEM_LIST, mustFixList: [] },
        requirements: createRequirements(),
        sha: SHA,
        readFile,
      }),
    ).toThrow('unknown key "verdict"');
  });
});

describe('renderStoryReview', () => {
  const render = (fieldMap) => {
    const requirements = fieldMap?.requirements ?? createRequirements();

    return renderStoryReview({
      body: '### Nits (0)\n\nNone.\n',
      requirements,
      evaluation: evaluate({ ...fieldMap, requirements }),
    });
  };
  const readData = (text) => JSON.parse(/<!-- afk-data:(.*) -->$/.exec(text)[1]);

  it('writes the heading, the counts, the table and the body', () => {
    const text = render();

    expect(text).toMatch(/^## Code review: pass\n\nStory #12: 4 items, 4 `done`\./);
    expect(text).toContain('### Must-fix (0)\n\nNone.');
    expect(text).toContain(
      `| \`B1\` A field that starts with \`=\` gets the guard. | \`done\` | \`${CODE}\`; test \`${TEST}\` |  |`,
    );
    expect(text).toContain('| `A2` `pnpm lint` is green. | `done` | CI |  |');
    expect(text).toContain('### Nits (0)\n\nNone.');
  });

  it('lists a blocking item as a numbered must-fix before the other findings', () => {
    const text = render({
      itemList: withItem({ id: 'B2', status: 'missing', note: 'Looked in guard.ts.' }),
      mustFixList: [{ location: CODE, title: 'A leak.', detail: 'Close it.' }],
    });

    expect(text).toMatch(/^## Code review: changes requested/);
    expect(text).toContain(
      '1. **`B2` is missing: The amount is never guarded.** Looked in guard.ts.',
    );
    expect(text).toContain(`2. **\`${CODE}\`: A leak.** Close it.`);
  });

  it('tells the owner where to answer when only a deviation is open', () => {
    expect(
      render({
        requirements: createRequirements([createDeviation(1, 'B2')]),
        itemList: withItem({ id: 'B2', status: 'deviated', note: 'guards the sign' }),
      }),
    ).toContain('**Waits on the owner.**');
  });

  it('keeps the table and the hidden data intact whatever the text holds', () => {
    const note = 'a | b\n--> <script> `x`';
    const text = render({ itemList: withItem({ id: 'A1', status: 'unclear', note }) });

    expect(text).toContain(String.raw`| a \| b --> <script> \`x\` |`.replaceAll('\\`', '`'));
    expect(text.match(/-->/g)).toHaveLength(3);
    expect(readData(text)).toMatchObject({
      story: 12,
      requirementVersion: createRequirements().version,
      mustFixList: [],
    });
    expect(readData(text).itemList.find(({ id }) => id === 'A1').note).toBe(note);
  });

  it('folds line breaks in a table row and keeps double spaces', () => {
    const note = '`"Ann  Marie"` keeps\r\n\n  its double space';
    const text = render({ itemList: withItem({ id: 'A1', status: 'unclear', note }) });

    expect(text).toContain('| `"Ann  Marie"` keeps its double space |');
  });

  it('closes a code span that the excerpt cuts', () => {
    const requirements = buildRequirements({
      issue: {
        number: 12,
        body: `## Acceptance criteria\n\n- [ ] ${'x'.repeat(130)} \`@decorator()\` stays.`,
      },
      commentList: [],
      humanList: [OWNER_LOGIN],
    });
    const text = render({
      requirements,
      itemList: [{ id: 'A1', status: 'done', evidenceList: ['CI'] }],
    });

    expect(text).toContain('`@decorat…`');
  });
});

describe('assertStoryBody', () => {
  it.each(['## Code review: pass', '### Must-fix (0)', '### Story items'])(
    'refuses a body with the heading %s',
    (heading) => {
      expect(() => assertStoryBody(`Text\n\n${heading}\n`)).toThrow('the script writes them');
    },
  );

  it('accepts the sections the model writes', () => {
    expect(() =>
      assertStoryBody('### Nits (1)\n\n### Earlier must-fix findings\n\n### Checks'),
    ).not.toThrow();
  });
});
