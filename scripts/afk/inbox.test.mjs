import { describe, expect, it } from 'vitest';

import { runMain } from './cli.mjs';
import { listInbox, listOwnerActions, main } from './inbox.mjs';
import { buildRequirements } from './requirements.mjs';
import { createTestContext, STORY_BODY, withMarker } from './testing/fixtures.mjs';

const HEAD_SHA = 'e'.repeat(40);
const RISKY_FILE = 'scripts/afk/queue.mjs';
const REPORT_MARKER = { role: 'team-lead', agent: 'team-lead-1', kind: 'report' };

const seedLabeledIssue = (ctx, { labelName, title }) => {
  const number = ctx.gh.seedIssue({ title });

  ctx.clock.advanceMinutes(1);
  ctx.gh.seedLabel({ number, labelName });
  ctx.clock.advanceMinutes(1);

  return number;
};

const seedRiskyPull = (
  ctx,
  { verdict = 'pass', markerFieldMap = {}, checkStatus = 'completed', ...fieldMap } = {},
) => {
  const number = ctx.gh.seedPull({
    headSha: HEAD_SHA,
    headPushedAt: ctx.clock.isoAfterMinutes(0),
    fileNameList: [RISKY_FILE],
    ...fieldMap,
  });

  ctx.gh.store.requiredCheckList = ['test'];
  ctx.gh.store.checkRunMap.set(HEAD_SHA, [
    { name: 'test', status: checkStatus, conclusion: 'success' },
  ]);
  ctx.clock.advanceMinutes(1);
  ctx.gh.seedComment({
    number,
    body: withMarker({
      role: 'code-reviewer',
      agent: 'code-reviewer-1',
      kind: 'review',
      sha: HEAD_SHA,
      verdict,
      mustfix: verdict === 'pass' ? 0 : 1,
      ...markerFieldMap,
    }),
  });

  return number;
};

// The verdict counts for the version of the requirements that the reviewer read.
const seedStoryPull = (ctx, story) =>
  seedRiskyPull(ctx, {
    fileNameList: ['docs/notes.md'],
    headRef: `TOOLS-${story}/x`,
    markerFieldMap: {
      story,
      req: buildRequirements({
        issue: ctx.gh.store.issueMap.get(story),
        commentList: [],
        humanList: ctx.config.humans,
      }).version,
    },
  });

const listActions = async (ctx) => {
  const itemList = await listInbox(ctx);

  return itemList.map(({ number, action }) => [number, action]);
};

const run = (ctx, argList = []) =>
  runMain(
    (list) => main(list, ({ dryRun }) => ({ ...ctx, gh: dryRun ? ctx.gh.asDryRun() : ctx.gh })),
    argList,
  );

describe('listInbox: issues', () => {
  it.each(['approved concept', 'in discovery'])(
    'leaves out a concept that is already "%s"',
    async (labelName) => {
      const ctx = createTestContext();

      ctx.gh.seedIssue({ labelList: ['idea', 'initial concept', labelName] });

      expect(await listActions(ctx)).toEqual([]);
    },
  );

  it('lists each waiting label, the longest wait first', async () => {
    const ctx = createTestContext();
    const late = ctx.gh.seedIssue({ title: 'Older issue, newer label' });
    const question = seedLabeledIssue(ctx, { labelName: 'needs input', title: 'A concept' });
    const stop = seedLabeledIssue(ctx, { labelName: 'needs human', title: 'A story' });

    ctx.gh.seedLabel({ number: late, labelName: 'initial concept' });
    seedLabeledIssue(ctx, { labelName: 'story', title: 'Not for the owner' });

    expect(await listActions(ctx)).toEqual([
      [question, 'answer the question'],
      [stop, 'decide, then remove "needs human"'],
      [late, 'accept or close the concept'],
    ]);
  });

  it('gives the first line of the last agent comment as the reason', async () => {
    const ctx = createTestContext();
    const number = seedLabeledIssue(ctx, { labelName: 'needs human', title: 'A story' });

    ctx.gh.seedComment({ number, body: withMarker(REPORT_MARKER, 'old') });
    ctx.clock.advanceMinutes(1);
    ctx.gh.seedComment({
      number,
      body: withMarker(REPORT_MARKER, '\n## B6 needs a decision\n\nMore.'),
    });

    expect(await listInbox(ctx)).toEqual([
      expect.objectContaining({ number, title: 'A story', reason: 'B6 needs a decision' }),
    ]);
  });

  it('leaves out a question that the owner answered', async () => {
    const ctx = createTestContext();
    const number = seedLabeledIssue(ctx, { labelName: 'needs input', title: 'A concept' });

    ctx.gh.seedComment({ number, body: 'Take the first option.' });

    expect(await listInbox(ctx)).toEqual([]);
  });
});

describe('listInbox: pull requests', () => {
  it('lists a reviewed risky pull request that waits on "approved" once', async () => {
    const ctx = createTestContext();
    const number = seedRiskyPull(ctx, { labelList: ['needs human'] });

    expect(await listActions(ctx)).toEqual([[number, 'set "approved"']]);
  });

  it.each([
    ['a draft', { draft: true }],
    ['one with a running check', { checkStatus: 'in_progress' }],
    ['one with a verdict for another head', { markerFieldMap: { sha: 'f'.repeat(40) } }],
    ['one with findings', { verdict: 'changes' }],
    ['one without a risky path', { fileNameList: ['docs/notes.md'] }],
  ])('leaves out %s', async (name, fieldMap) => {
    const ctx = createTestContext();

    seedRiskyPull(ctx, fieldMap);

    expect(await listInbox(ctx)).toEqual([]);
  });

  it('counts the wait from the verdict', async () => {
    const ctx = createTestContext();

    seedRiskyPull(ctx);

    expect(await listInbox(ctx)).toEqual([
      expect.objectContaining({ since: '2026-12-20T10:01:00.000Z' }),
    ]);
  });

  it('names the deviation that waits for an answer', async () => {
    const ctx = createTestContext();
    const number = seedRiskyPull(ctx, {
      fileNameList: ['docs/notes.md'],
      verdict: 'changes',
      markerFieldMap: { wait: 'human' },
    });

    expect(await listActions(ctx)).toEqual([[number, 'accept or reject the deviation']]);
  });

  it('asks for the criteria that the story does not have', async () => {
    const ctx = createTestContext();
    const story = ctx.gh.seedIssue({ labelList: ['story'], body: 'No lists.' });
    const number = seedRiskyPull(ctx, {
      fileNameList: ['docs/notes.md'],
      headRef: `TOOLS-${story}/x`,
    });

    expect(await listActions(ctx)).toEqual([[number, `add acceptance criteria to #${story}`]]);
  });

  it('lists the pull request of a fork next to the rest of the list', async () => {
    const ctx = createTestContext();
    const story = ctx.gh.seedIssue({ labelList: ['story'], body: 'No lists.' });
    const number = seedRiskyPull(ctx, {
      fileNameList: ['docs/notes.md'],
      headRef: `TOOLS-${story}/x`,
      isFork: true,
    });

    expect(await listActions(ctx)).toEqual([
      [
        number,
        `read it yourself: the author or the fork is not trusted; add acceptance criteria to #${story}`,
      ],
    ]);
  });

  it('shows a question next to the approval that does not answer it', async () => {
    const ctx = createTestContext();
    const number = seedRiskyPull(ctx, { labelList: ['needs human', 'needs input'] });

    expect(await listActions(ctx)).toEqual([
      [number, 'set "approved"; decide, then remove "needs input"'],
    ]);
  });

  it.each([
    ['a new gate', { gate: 'new-gate', detail: {} }],
    ['a new reason of the verdict', { gate: 'verdict', detail: { reason: 'new-reason' } }],
    ['a gate without a detail', { gate: 'new-gate' }],
  ])('shows %s without advice', (name, gate) => {
    const gates = { gateList: [{ ...gate, waitingOn: 'human' }], waitingOnList: ['human'] };

    expect(listOwnerActions(gates, { needsHumanLabel: 'needs human' })).toEqual([
      `look at the gate "${gate.gate}"`,
    ]);
  });

  it('names a label of the pull request, but leaves a label of the story to the story', async () => {
    const ctx = createTestContext();
    const story = ctx.gh.seedIssue({ labelList: ['story', 'needs human'], body: STORY_BODY });
    const own = seedRiskyPull(ctx, {
      fileNameList: ['docs/notes.md'],
      headRef: 'fix/notes',
      labelList: ['needs human'],
    });

    seedStoryPull(ctx, story);

    expect(await listActions(ctx)).toEqual([
      [story, 'decide, then remove "needs human"'],
      [own, 'decide, then remove "needs human"'],
    ]);
  });
});

describe('afk:inbox', () => {
  it('prints what to do, since when and the link, and writes nothing', async () => {
    const ctx = createTestContext();
    const number = seedRiskyPull(ctx, { title: 'Change the queue' });
    const { output } = await run(ctx);

    expect(output).toContain(`#${number} Change the queue\n  set "approved" (since 2026-12-20)`);
    expect(output).toContain(`/pull/${number}`);
    expect(ctx.gh.getLabelNameList(number)).toEqual([]);
  });

  it('says that nothing waits', async () => {
    expect(await run(createTestContext())).toMatchObject({ output: 'Nothing waits on you.' });
  });

  it('prints JSON with --json', async () => {
    const ctx = createTestContext();
    const number = seedRiskyPull(ctx);

    expect(await run(ctx, ['--json'])).toMatchObject({
      output: { ok: true, itemList: [{ number, action: 'set "approved"' }] },
    });
  });

  it('refuses an argument it does not know', async () => {
    expect(await run(createTestContext(), ['7'])).toMatchObject({
      output: { error: { code: 'usage' } },
    });
  });
});

const seedUnreviewedPull = (ctx, labelList = []) => {
  ctx.gh.store.requiredCheckList = ['test'];
  ctx.gh.store.checkRunMap.set(HEAD_SHA, [
    { name: 'test', status: 'completed', conclusion: 'success' },
  ]);

  return ctx.gh.seedPull({ headSha: HEAD_SHA, labelList });
};

describe('a pull request without a verdict', () => {
  it('shows a question on a pull request that no reviewer takes because of it', async () => {
    const ctx = createTestContext();
    const number = seedUnreviewedPull(ctx, ['needs input']);

    expect(await listActions(ctx)).toEqual([[number, 'decide, then remove "needs input"']]);
  });

  it('leaves out a question that the owner answered: the reviewer takes it now', async () => {
    const ctx = createTestContext();
    const number = seedUnreviewedPull(ctx, []);

    ctx.gh.seedLabel({ number, labelName: 'needs input' });
    ctx.clock.advanceMinutes(1);
    ctx.gh.seedComment({ number, body: 'Take the first one.' });

    expect(await listActions(ctx)).toEqual([]);
  });

  it('leaves out a pull request that only waits for its first review', async () => {
    const ctx = createTestContext();

    seedUnreviewedPull(ctx);

    expect(await listActions(ctx)).toEqual([]);
  });
});
