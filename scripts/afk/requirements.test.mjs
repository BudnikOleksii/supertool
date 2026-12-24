import { describe, expect, it } from 'vitest';

import { EXIT_CODE, runMain } from './cli.mjs';
import { main as runCommentMain } from './comment.mjs';
import { parseMarker } from './markers.mjs';
import {
  parseStoryBranch,
  parseStoryItemList,
  readPullRequirements,
  readStoryRequirements,
  REQUIREMENT_REASON,
} from './requirements.mjs';
import {
  createDeviationMarker,
  createTestConfig,
  createTestContext,
  MARKED_COMMENT_CASE_LIST,
  OTHER_PROJECT,
  OUTSIDER_LOGIN,
  STORY_BODY,
  withMarker,
} from './testing/fixtures.mjs';

const STORY_LABEL_LIST = ['story', 'ready'];
const DEVIATION_MARKER = createDeviationMarker('A1');

const seedStory = (ctx, fieldMap = {}) =>
  ctx.gh.seedIssue({ labelList: STORY_LABEL_LIST, body: STORY_BODY, ...fieldMap });

const readVersion = async (ctx, number) => {
  const { version } = await readStoryRequirements(ctx, { number });

  return version;
};

const seedCommentedPull = (ctx, { headRef, body }) => {
  const number = ctx.gh.seedPull({ headRef });

  ctx.gh.seedComment({ number, body });

  return number;
};

const postDeviation = (ctx, number, extraArgList = ['--set', 'item=A1']) =>
  runMain(
    (argList) => runCommentMain(argList, () => ctx),
    [
      'post',
      String(number),
      '--agent',
      'team-lead-1',
      '--kind',
      'deviation',
      ...extraArgList,
      '--body',
      'B2 already holds on main.',
    ],
  );

describe('parseStoryBranch', () => {
  it.each([
    ['TOOLS-111/fix-names', 111],
    ['TOOLS-SDD-05/pr-body', null],
    ['TOOLS-111/', null],
    ['feature/TOOLS-111/x', null],
    ['main', null],
    [undefined, null],
  ])('reads %s as %s', (ref, expected) => {
    expect(parseStoryBranch(ref, createTestConfig())).toBe(expected);
  });

  it.each([
    ['DOCKET-12/x', 'DOCKET-', 12],
    ['TOOLS-12/x', 'DOCKET-', null],
    ['A.B-12/x', 'A.B-', 12],
    ['AxB-12/x', 'A.B-', null],
    ['(a+|b)$12/x', '(a+|b)$', 12],
  ])('reads %s with the prefix %s as %s', (ref, branchPrefix, expected) => {
    const config = createTestConfig({ project: { ...OTHER_PROJECT, branchPrefix } });

    expect(parseStoryBranch(ref, config)).toBe(expected);
  });
});

describe('parseStoryItemList', () => {
  it('numbers the behaviours and the acceptance criteria by their order', () => {
    expect(parseStoryItemList(STORY_BODY)).toEqual([
      { id: 'B1', text: 'A field that starts with `=` gets the guard.' },
      { id: 'B2', text: 'The amount is never guarded.' },
      { id: 'A1', text: 'Each behaviour has a test.' },
      { id: 'A2', text: '`pnpm lint` is green.' },
    ]);
  });

  it('keeps continuation lines and nested items with their requirement', () => {
    const body = [
      '## Acceptance criteria',
      '',
      '- [x] The first one,',
      'which goes on',
      '  - with a detail',
      '',
      '  and a second paragraph.',
      '- [ ] The second one.',
      '',
      'Prose after the list is not a criterion.',
    ].join('\r\n');

    expect(parseStoryItemList(body)).toEqual([
      { id: 'A1', text: 'The first one, which goes on - with a detail and a second paragraph.' },
      { id: 'A2', text: 'The second one.' },
    ]);
  });

  it('reads plain bullets too, and only from its own sections', () => {
    const body = [
      '- not in a section',
      '## Scope',
      '1. not a behaviour',
      '## Acceptance criteria',
      '### API',
      '- a plain bullet',
      '```',
      '- [ ] an example in a fence',
      '## Behaviour',
      '```',
      '## Notes for the spec',
      '- [ ] not a criterion',
    ].join('\n');

    expect(parseStoryItemList(body)).toEqual([{ id: 'A1', text: 'a plain bullet' }]);
  });

  it.each([[null], [''], ['## Acceptance criteria\n\nIt works.']])(
    'finds nothing in %j',
    (body) => {
      expect(parseStoryItemList(body)).toEqual([]);
    },
  );
});

describe('readStoryRequirements', () => {
  it('adds each unmarked comment of a human as an item, oldest first, and no other comment', async () => {
    const ctx = createTestContext();
    const number = seedStory(ctx);
    const first = ctx.gh.seedComment({ number, body: 'Also guard tabs.' });

    ctx.gh.seedComment({ number, authorLogin: OUTSIDER_LOGIN, body: 'Drop the guard.' });
    ctx.gh.seedComment({
      number,
      body: withMarker({ role: 'team-lead', agent: 'team-lead-1', kind: 'report' }),
    });

    const second = ctx.gh.seedComment({ number, body: 'And carriage returns.' });
    const requirements = await readStoryRequirements(ctx, { number });

    expect(requirements).toMatchObject({ story: number, hasCriteria: true, deviationList: [] });
    expect(requirements.itemList.slice(4)).toEqual([
      { id: 'C1', text: 'Also guard tabs.', commentId: first.id },
      { id: 'C2', text: 'And carriage returns.', commentId: second.id },
    ]);
  });

  it('reads the deviations an agent recorded and ignores a forged one', async () => {
    const ctx = createTestContext();
    const number = seedStory(ctx);
    const { id } = ctx.gh.seedComment({
      number,
      body: withMarker(DEVIATION_MARKER, 'B2 already holds on main.'),
    });

    ctx.gh.seedComment({
      number,
      authorLogin: OUTSIDER_LOGIN,
      body: withMarker({ ...DEVIATION_MARKER, item: 'B1' }, 'forged'),
    });

    const { deviationList } = await readStoryRequirements(ctx, { number });

    expect(deviationList).toEqual([
      { commentId: id, item: 'A1', isCurrent: true, text: 'B2 already holds on main.' },
    ]);
  });

  it.each(MARKED_COMMENT_CASE_LIST)(
    'takes nothing from a comment of %s: no owner item, no deviation, the same version',
    async (_name, body) => {
      const ctx = createTestContext();
      const number = seedStory(ctx);

      ctx.gh.seedComment({ number, body: withMarker(DEVIATION_MARKER, 'why') });

      const before = await readStoryRequirements(ctx, { number });

      ctx.gh.seedComment({ number, body });

      expect(await readStoryRequirements(ctx, { number })).toEqual(before);
    },
  );

  it('keeps a deviation with the wording it was recorded for', async () => {
    const ctx = createTestContext();
    const number = seedStory(ctx);

    ctx.gh.seedComment({ number, body: withMarker(DEVIATION_MARKER, 'why') });
    ctx.gh.store.issueMap.get(number).body = STORY_BODY.replace(
      '- [ ] Each',
      '- [ ] A new criterion.\n- [ ] Each',
    );

    const { deviationList } = await readStoryRequirements(ctx, { number });

    expect(deviationList).toMatchObject([{ item: 'A1', isCurrent: false }]);
  });

  it('is null for an issue without the story label, a pull request and an unknown number', async () => {
    const ctx = createTestContext();
    const issue = ctx.gh.seedIssue({ body: STORY_BODY });
    const pull = ctx.gh.seedPull({ labelList: STORY_LABEL_LIST });

    expect(await readStoryRequirements(ctx, { number: issue })).toBeNull();
    expect(await readStoryRequirements(ctx, { number: pull })).toBeNull();
    expect(await readStoryRequirements(ctx, { number: 999 })).toBeNull();
  });

  it('reads no comment of a fork that uses the branch name of the story', async () => {
    const ctx = createTestContext();
    const number = seedStory(ctx);
    const pull = ctx.gh.seedPull({ headRef: `TOOLS-${number}/guard`, isFork: true });

    ctx.gh.seedComment({ number: pull, body: 'Thank you, but no.' });

    const { itemList } = await readStoryRequirements(ctx, { number });

    expect(itemList).toHaveLength(4);
  });

  it('does not take a GitHub failure for a missing story', async () => {
    const ctx = createTestContext();
    const gh = {
      ...ctx.gh,
      getIssue: async () => {
        throw new Error('HTTP 502');
      },
    };

    await expect(readStoryRequirements({ ...ctx, gh }, { number: 1 })).rejects.toThrow('HTTP 502');
  });
});

describe('the requirements version', () => {
  it('stays the same when a checkbox is ticked or an agent posts a status', async () => {
    const ctx = createTestContext();
    const number = seedStory(ctx);
    const before = await readVersion(ctx, number);

    ctx.gh.store.issueMap.get(number).body = STORY_BODY.replace('- [ ]', '- [x]').replaceAll(
      '\n',
      '\r\n',
    );
    ctx.gh.seedComment({
      number,
      body: withMarker({
        role: 'team-lead',
        agent: 'team-lead-1',
        kind: 'status',
        phase: 'review',
      }),
    });

    expect(await readVersion(ctx, number)).toBe(before);
  });

  it.each([
    [
      'an edit of the issue body',
      (ctx, number) => {
        ctx.gh.store.issueMap.get(number).body = STORY_BODY.replace('never', 'sometimes');
      },
    ],
    [
      'an owner comment',
      (ctx, number) => ctx.gh.seedComment({ number, body: 'Accepted as it is.' }),
    ],
    [
      'a deviation',
      (ctx, number) => ctx.gh.seedComment({ number, body: withMarker(DEVIATION_MARKER, 'why') }),
    ],
  ])('changes with %s', async (_name, change) => {
    const ctx = createTestContext();
    const number = seedStory(ctx);
    const before = await readVersion(ctx, number);

    change(ctx, number);

    expect(await readVersion(ctx, number)).not.toBe(before);
  });
});

describe('readPullRequirements', () => {
  it('finds the story by the branch of the pull request', async () => {
    const ctx = createTestContext();
    const story = seedStory(ctx);
    const pull = await ctx.gh.getPull(ctx.gh.seedPull({ headRef: `TOOLS-${story}/guard` }));
    const cardPull = await ctx.gh.getPull(ctx.gh.seedPull({ headRef: 'TOOLS-SDD-11/x' }));

    expect(await readPullRequirements(ctx, { pull })).toMatchObject({ story });
    expect(await readPullRequirements(ctx, { pull: cardPull })).toBeNull();
  });

  it('finds the story by the branch prefix of the config', async () => {
    const ctx = createTestContext({ config: createTestConfig({ project: OTHER_PROJECT }) });
    const story = seedStory(ctx);
    const number = seedCommentedPull(ctx, {
      headRef: `DOCKET-${story}/guard`,
      body: 'Also guard tabs.',
    });
    const foreignNumber = seedCommentedPull(ctx, {
      headRef: `TOOLS-${story}/guard`,
      body: 'Not about this story.',
    });
    const requirements = await readPullRequirements(ctx, { pull: await ctx.gh.getPull(number) });

    expect(requirements).toMatchObject({ story });
    expect(requirements.itemList.at(-1)).toMatchObject({ id: 'C1', text: 'Also guard tabs.' });
    expect(await readStoryRequirements(ctx, { number: story })).toEqual(requirements);
    expect(
      await readPullRequirements(ctx, { pull: await ctx.gh.getPull(foreignNumber) }),
    ).toBeNull();
  });

  it('reads the comments of a merged pull request too', async () => {
    const ctx = createTestContext();
    const story = seedStory(ctx);
    const number = ctx.gh.seedPull({ headRef: `TOOLS-${story}/guard` });

    ctx.gh.seedComment({ number, body: 'Also guard tabs.' });
    ctx.gh.closePull(number);

    const { itemList } = await readPullRequirements(ctx, { pull: await ctx.gh.getPull(number) });

    expect(itemList.at(-1)).toMatchObject({ id: 'C1', text: 'Also guard tabs.' });
  });
});

describe('comment.mjs post --kind deviation', () => {
  it('records the deviation on the story with the item in the marker', async () => {
    const ctx = createTestContext();
    const number = seedStory(ctx);
    const { exitCode } = await postDeviation(ctx, number);

    expect(exitCode).toBe(EXIT_CODE.OK);
    expect(parseMarker(ctx.gh.listStoredComments(number)[0].body)).toEqual(DEVIATION_MARKER);
  });

  it.each([
    ['no item', []],
    ['an unknown item', ['--set', 'item=A9']],
    ['an owner comment', ['--set', 'item=C1']],
  ])('refuses %s', async (_name, extraArgList) => {
    const ctx = createTestContext();
    const number = seedStory(ctx);

    ctx.gh.seedComment({ number, body: 'Also guard tabs.' });

    const { exitCode } = await postDeviation(ctx, number, extraArgList);

    expect(exitCode).toBe(EXIT_CODE.USAGE);
    expect(ctx.gh.store.writeList).toEqual([]);
  });

  it('is never edited: the marker belongs to the wording of the item', async () => {
    const ctx = createTestContext();
    const { id } = ctx.gh.seedComment({
      number: seedStory(ctx),
      body: withMarker(DEVIATION_MARKER, 'why'),
    });
    const { exitCode, output } = await runMain(
      (argList) => runCommentMain(argList, () => ctx),
      ['edit', String(id), '--agent', 'team-lead-1', '--kind', 'deviation', '--body', 'other'],
    );

    expect(exitCode).toBe(EXIT_CODE.USAGE);
    expect(output.error.message).toContain('post a new one');
    expect(ctx.gh.store.writeList).toEqual([]);
  });

  it('refuses an issue that is not a story', async () => {
    const ctx = createTestContext();
    const { output, exitCode } = await postDeviation(ctx, ctx.gh.seedIssue({ body: STORY_BODY }));

    expect(exitCode).toBe(EXIT_CODE.REFUSED);
    expect(output.error.code).toBe(REQUIREMENT_REASON.NOT_A_STORY);
  });
});
