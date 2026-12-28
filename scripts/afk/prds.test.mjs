import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { EXIT_CODE, runMain } from './cli.mjs';
import {
  checkPrdTree,
  createPrdStories,
  INVALID_PRD_CODE,
  listPrdProblems,
  main,
  parsePrd,
  PRDS_DIR,
  readPullPrd,
} from './prds.mjs';
import { createTestConfig, createTestContext, OUTSIDER_LOGIN } from './testing/fixtures.mjs';
import {
  createPrdFileMap,
  createStoryText,
  failSecondIssue,
  FIRST_STORY_ID,
  listPrdFileNames,
  PRD_NAME,
  PRD_TEXT,
  SECOND_STORY_ID,
  seedPrdFiles,
} from './testing/prd-fixtures.mjs';
import { parseBlockerNumberList } from './unblock.mjs';

const HEAD_SHA = 'e'.repeat(40);
const PULL_NUMBER = 77;
const FIRST_PATH = `stories/${FIRST_STORY_ID}.md`;
const SECOND_PATH = `stories/${SECOND_STORY_ID}.md`;

const rootList = [];

afterEach(() => {
  for (const root of rootList.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

const createPrd = (overrideMap, name = PRD_NAME) =>
  parsePrd({
    name,
    fileList: Object.entries(createPrdFileMap(overrideMap)).map(([path, text]) => ({ path, text })),
  });

const createTree = (fileMap) => {
  const root = mkdtempSync(join(tmpdir(), 'afk-prds-'));

  rootList.push(root);

  for (const [path, text] of Object.entries(fileMap)) {
    const filePath = join(root, PRDS_DIR, path);

    mkdirSync(dirname(filePath), { recursive: true });
    writeFileSync(filePath, text);
  }

  return root;
};

const createStories = (ctx, prd = createPrd()) =>
  createPrdStories(ctx, { prd, pullNumber: PULL_NUMBER });

const seedPrdPull = (ctx, { fileMap = createPrdFileMap(), fileNameList } = {}) => {
  seedPrdFiles(ctx.gh, { headSha: HEAD_SHA, fileMap });

  return ctx.gh.seedPull({
    headSha: HEAD_SHA,
    fileNameList: fileNameList ?? listPrdFileNames(fileMap),
  });
};

describe('listPrdProblems', () => {
  it('finds nothing in a valid PRD', () => {
    expect(listPrdProblems(createPrd())).toEqual([]);
  });

  it.each([
    [
      'a missing section',
      { 'prd.md': PRD_TEXT.replace('## Architecture impact', '## Other') },
      'prd.md: needs the section "## Architecture impact"',
    ],
    [
      'a PRD without a title',
      { 'prd.md': PRD_TEXT.replace('# Recurring transactions', 'Text') },
      'prd.md: must start with a "# " title',
    ],
    [
      'a story without behaviour',
      { [FIRST_PATH]: createStoryText().replace('## Behaviour', '## What') },
      `${FIRST_PATH}: needs a list under "## Behaviour"`,
    ],
    [
      'a story without criteria',
      { [FIRST_PATH]: createStoryText().replace('## Acceptance criteria', '## Notes') },
      `${FIRST_PATH}: needs a list under "## Acceptance criteria"`,
    ],
    [
      'a story without a title',
      { [FIRST_PATH]: createStoryText().replace('# Store the rule', 'Text') },
      `${FIRST_PATH}: must start with a "# " title`,
    ],
    [
      'an unknown dependency',
      { [SECOND_PATH]: createStoryText({ dependsOn: '09-nothing' }) },
      `${SECOND_PATH}: depends on "09-nothing", which is not an earlier story of this PRD`,
    ],
    [
      'a dependency on a later story',
      { [FIRST_PATH]: createStoryText({ dependsOn: SECOND_STORY_ID }) },
      `${FIRST_PATH}: depends on "${SECOND_STORY_ID}", which is not an earlier story of this PRD`,
    ],
    [
      'a story that names an issue as its blocker',
      { [FIRST_PATH]: `${createStoryText()}\n\nBlocked by #12` },
      `${FIRST_PATH}: must name its blockers with "Depends on:", not with "Blocked by"`,
    ],
    [
      'two stories with one number',
      { 'stories/01-other.md': createStoryText() },
      'stories: the number 01 is used twice',
    ],
    [
      'an unknown file',
      { 'stories/notes.txt': 'x' },
      'stories/notes.txt: is neither prd.md nor a story file',
    ],
  ])('names %s', (_name, overrideMap, problem) => {
    expect(listPrdProblems(createPrd(overrideMap))).toEqual([`${PRD_NAME}: ${problem}`]);
  });

  it('names a missing prd.md, a folder without a number and a PRD without stories', () => {
    expect(listPrdProblems(parsePrd({ name: 'recurring', fileList: [] }))).toEqual([
      'recurring: the folder must be named <NNN>-<slug>',
      'recurring: prd.md: is missing',
      'recurring: stories: needs at least one story file',
    ]);
  });
});

describe('listPrdProblems: lines that only look like a dependency', () => {
  it.each([
    `- Depends on: ${FIRST_STORY_ID}`,
    `**Depends on:** ${FIRST_STORY_ID}`,
    `depends on: ${FIRST_STORY_ID}`,
    `Depends on ${FIRST_STORY_ID}`,
    `1. Depends on: ${FIRST_STORY_ID}`,
    `Depends on the story ${FIRST_STORY_ID}`,
    `- Depends on: ${FIRST_PATH}`,
    `Depends on the story \`${FIRST_PATH}\``,
    `2) **Depends on** \`${FIRST_STORY_ID}\``,
  ])('names %s', (line) => {
    const text = createStoryText().replace('## Behaviour', `${line}\n\n## Behaviour`);

    expect(listPrdProblems(createPrd({ [SECOND_PATH]: text }))).toEqual([
      `${PRD_NAME}: ${SECOND_PATH}: "${line}" is not read as a dependency; write "Depends on: <NN>-<slug>"`,
    ]);
  });
});

describe('listPrdProblems: ordinary text with the words of a dependency', () => {
  it.each([
    '- Depends on the chosen period, the list shows other rows.',
    'depends on the 12-hour clock of the browser.',
    'What the total shows depends on 01-table.',
  ])('takes "%s"', (line) => {
    const text = createStoryText().replace('## Behaviour', `${line}\n\n## Behaviour`);

    expect(listPrdProblems(createPrd({ [SECOND_PATH]: text }))).toEqual([]);
  });
});

describe('prds.mjs check', () => {
  it('passes while there is no PRD', () => {
    expect(checkPrdTree(createTree({}))).toEqual({ ok: true, prdCount: 0, problemList: [] });
  });

  it('reads the folders and exits with 1 on a problem', async () => {
    const validMap = Object.fromEntries(
      Object.entries(createPrdFileMap()).map(([path, text]) => [`${PRD_NAME}/${path}`, text]),
    );
    const valid = await main(['check'], undefined, createTree(validMap));
    const invalid = await main(
      ['check'],
      undefined,
      createTree({ ...validMap, 'README.md': 'x', [`${PRD_NAME}/prd.md`]: '# Title' }),
    );

    expect(valid).toEqual({
      output: { ok: true, prdCount: 1, problemList: [] },
      exitCode: EXIT_CODE.OK,
    });
    expect(invalid.exitCode).toBe(EXIT_CODE.FAILURE);
    expect(invalid.output.problemList).toContain('README.md: is not a folder of a PRD');
    expect(invalid.output.problemList).toContain(
      `${PRD_NAME}: prd.md: needs the section "## Problem"`,
    );
  });
});

describe('readPullPrd', () => {
  it('reads the PRD of a pull request at its head SHA', async () => {
    const ctx = createTestContext();
    const number = seedPrdPull(ctx, {
      fileNameList: [...listPrdFileNames(), 'docs/architecture/target-architecture.md'],
    });
    const prd = await readPullPrd(ctx, { number, headSha: HEAD_SHA });

    expect(prd.name).toBe(PRD_NAME);
    expect(prd.storyList.map(({ id }) => id)).toEqual([FIRST_STORY_ID, SECOND_STORY_ID]);
  });

  it.each([
    ['no PRD', ['docs/readme.md'], 'it holds 0'],
    ['two PRDs', [...listPrdFileNames(), `${PRDS_DIR}/002-other/prd.md`], 'it holds 2'],
  ])('refuses a pull request with %s', async (_name, fileNameList, text) => {
    const ctx = createTestContext();
    const number = seedPrdPull(ctx, { fileNameList });

    await expect(readPullPrd(ctx, { number, headSha: HEAD_SHA })).rejects.toMatchObject({
      code: INVALID_PRD_CODE,
      message: expect.stringContaining(text),
    });
  });

  it('leaves out a story file that the pull request removes', async () => {
    const ctx = createTestContext();
    const number = seedPrdPull(ctx);
    const removedPath = `${PRDS_DIR}/${PRD_NAME}/stories/03-old.md`;

    ctx.gh.store.pullMap.get(number).fileList.push({ filename: removedPath, status: 'removed' });

    const prd = await readPullPrd(ctx, { number, headSha: HEAD_SHA });

    expect(prd.storyList.map(({ id }) => id)).toEqual([FIRST_STORY_ID, SECOND_STORY_ID]);
  });

  it('refuses a PRD with a wrong format', async () => {
    const ctx = createTestContext();
    const number = seedPrdPull(ctx, { fileMap: createPrdFileMap({ 'prd.md': '# Title' }) });

    await expect(readPullPrd(ctx, { number, headSha: HEAD_SHA })).rejects.toMatchObject({
      code: INVALID_PRD_CODE,
    });
  });
});

describe('createPrdStories', () => {
  it('creates one issue per story with its text, its blockers and a link to the PRD', async () => {
    const ctx = createTestContext();
    const { storyList } = await createStories(ctx);
    const [first, second] = await Promise.all(
      storyList.map(({ number }) => ctx.gh.getIssue(number)),
    );

    expect(first.title).toBe('Store the rule');
    expect(first.body).toContain('## Behaviour\n\n1. A rule is stored.');
    expect(first.body).toContain(`${PRDS_DIR}/${PRD_NAME}/prd.md`);
    expect(first.body).toContain(`#${PULL_NUMBER}`);
    expect(parseBlockerNumberList(first.body)).toEqual([]);
    expect(parseBlockerNumberList(second.body)).toEqual([first.number]);
    expect(second.body).not.toContain('Depends on:');
  });

  it('leaves the start of the first stories to a human while autoReady is off', async () => {
    const ctx = createTestContext();
    const { storyList } = await createStories(ctx);

    expect(storyList.map(({ number }) => ctx.gh.getLabelNameList(number))).toEqual([
      ['story'],
      ['story', 'blocked'],
    ]);
  });

  it('marks a story without dependencies as ready while autoReady is on', async () => {
    const ctx = createTestContext({
      config: createTestConfig({ prdStories: { autoReady: true } }),
    });
    const { storyList } = await createStories(ctx);

    expect(storyList.map(({ number }) => ctx.gh.getLabelNameList(number))).toEqual([
      ['story', 'ready'],
      ['story', 'blocked'],
    ]);
  });

  it('creates only the missing issues after a stop half-way, also when one is closed', async () => {
    const ctx = createTestContext();

    failSecondIssue(ctx.gh);

    await expect(createStories(ctx)).rejects.toThrow('network');

    const [first] = await ctx.gh.listIssues({ labelList: ['story'] });

    await ctx.gh.closeIssue(first.number);

    const second = await createStories(ctx);
    const third = await createStories(ctx);

    expect(second.createdList).toHaveLength(1);
    expect(second.storyList[0].number).toBe(first.number);
    expect(third).toEqual({ createdList: [], storyList: second.storyList });
  });

  it('does not take an issue of an outsider for a story of the PRD', async () => {
    const ctx = createTestContext();

    ctx.gh.seedIssue({
      labelList: ['story'],
      authorLogin: OUTSIDER_LOGIN,
      body: `<!-- prd-story: ${PRD_NAME}/${FIRST_STORY_ID} -->`,
    });

    const { createdList } = await createStories(ctx);

    expect(createdList).toHaveLength(2);
  });
});

describe('prds.mjs create-stories', () => {
  it('creates the stories of a merged pull request', async () => {
    const ctx = createTestContext();
    const number = seedPrdPull(ctx);

    ctx.gh.closePull(number);

    const { output } = await main(['create-stories', String(number)], () => ctx);

    expect(output).toMatchObject({ ok: true, pr: number });
    expect(output.createdList).toHaveLength(2);
  });

  it('refuses a pull request that is not merged, and creates nothing', async () => {
    const ctx = createTestContext();
    const number = seedPrdPull(ctx);
    const { exitCode } = await runMain(
      (argList) => main(argList, () => ctx),
      ['create-stories', String(number)],
    );

    expect(exitCode).toBe(EXIT_CODE.REFUSED);
    expect(await ctx.gh.listIssues({ labelList: ['story'] })).toEqual([]);
  });

  it('rejects an unknown command', async () => {
    const { exitCode } = await runMain((argList) => main(argList), ['publish']);

    expect(exitCode).toBe(EXIT_CODE.USAGE);
  });
});
