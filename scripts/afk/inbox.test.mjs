import { describe, expect, it } from 'vitest';

import { runMain } from './cli.mjs';
import { listInbox, main } from './inbox.mjs';
import { createTestContext, withMarker } from './testing/fixtures.mjs';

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

const seedRiskyPull = (ctx, { verdict = 'pass', ...fieldMap } = {}) => {
  const number = ctx.gh.seedPull({
    headSha: HEAD_SHA,
    headPushedAt: ctx.clock.isoAfterMinutes(0),
    fileNameList: [RISKY_FILE],
    ...fieldMap,
  });

  ctx.gh.store.requiredCheckList = ['test'];
  ctx.gh.store.checkRunMap.set(HEAD_SHA, [
    { name: 'test', status: 'completed', conclusion: 'success' },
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
    }),
  });

  return number;
};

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
    ['one with findings', { verdict: 'changes' }],
    ['one without a risky path', { fileNameList: ['docs/notes.md'] }],
  ])('leaves out %s', async (name, fieldMap) => {
    const ctx = createTestContext();

    seedRiskyPull(ctx, fieldMap);

    expect(await listInbox(ctx)).toEqual([]);
  });

  it('leaves out one that the reviewer has not read', async () => {
    const ctx = createTestContext();

    ctx.gh.seedPull({ fileNameList: [RISKY_FILE] });

    expect(await listInbox(ctx)).toEqual([]);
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
