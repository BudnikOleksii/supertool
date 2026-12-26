import { describe, expect, it } from 'vitest';

import { createRefusal, EXIT_CODE, runMain } from './cli.mjs';
import { createTestContext, OUTSIDER_LOGIN, stubStaleBlockedList } from './testing/fixtures.mjs';
import { main, parseBlockerNumberList, unblockStories } from './unblock.mjs';

const BLOCKED_LABEL_LIST = ['story', 'blocked'];

describe('parseBlockerNumberList', () => {
  it.each([
    ['a plain line', 'Blocked by #12', [12]],
    ['several blockers', 'Story text\n\nBlocked by #12, #34 and #56\n', [12, 34, 56]],
    ['a colon and bold markup', '**Blocked by:** #7', [7]],
    ['a list item', '- Blocked by #3', [3]],
    ['any letter case', 'blocked BY #9', [9]],
    ['duplicates', 'Blocked by #4, #4', [4]],
    ['no line at all', 'Depends on #12', []],
    ['references to other repositories', 'Blocked by other/repo#5 and #6', [6]],
    ['numbers mentioned on other lines', 'See #1\nBlocked by #2\nRelated #3', [2]],
    ['a missing body', null, []],
  ])('reads %s', (_name, body, expected) => {
    expect(parseBlockerNumberList(body)).toEqual(expected);
  });
});

describe('unblockStories', () => {
  it('moves a blocked story to ready when every blocker is closed', async () => {
    const ctx = createTestContext();
    const first = ctx.gh.seedIssue({ state: 'closed' });
    const second = ctx.gh.seedIssue({ state: 'closed' });
    const story = ctx.gh.seedIssue({
      labelList: BLOCKED_LABEL_LIST,
      body: `Blocked by #${first}, #${second}`,
    });
    const result = await unblockStories(ctx);

    expect(result).toEqual({
      ok: true,
      unblockedList: [{ number: story, blockerNumberList: [first, second] }],
      stillBlockedList: [],
      skippedList: [],
    });
    expect(ctx.gh.getLabelNameList(story)).toEqual(['story', 'ready']);
  });

  it('keeps a story blocked while one blocker is open or does not exist', async () => {
    const ctx = createTestContext();
    const closed = ctx.gh.seedIssue({ state: 'closed' });
    const open = ctx.gh.seedIssue();
    const story = ctx.gh.seedIssue({
      labelList: BLOCKED_LABEL_LIST,
      body: `Blocked by #${closed}, #${open}, #4040`,
    });
    const result = await unblockStories(ctx);

    expect(result.stillBlockedList).toEqual([{ number: story, openBlockerList: [open, 4040] }]);
    expect(ctx.gh.getLabelNameList(story)).toEqual(BLOCKED_LABEL_LIST);
    expect(ctx.gh.store.writeList).toEqual([]);
  });

  it('leaves a blocked story without a Blocked by line alone', async () => {
    const ctx = createTestContext();
    const story = ctx.gh.seedIssue({
      labelList: BLOCKED_LABEL_LIST,
      body: 'No dependencies named.',
    });

    const { skippedList } = await unblockStories(ctx);

    expect(skippedList).toEqual([{ number: story, reason: 'no-blockers-listed' }]);
  });

  it('never unblocks from the body of an issue opened by an outsider', async () => {
    const ctx = createTestContext();
    const closed = ctx.gh.seedIssue({ state: 'closed' });
    const story = ctx.gh.seedIssue({
      authorLogin: OUTSIDER_LOGIN,
      labelList: BLOCKED_LABEL_LIST,
      body: `Blocked by #${closed}`,
    });

    const { skippedList } = await unblockStories(ctx);

    expect(skippedList).toEqual([{ number: story, reason: 'untrusted-author' }]);
    expect(ctx.gh.getLabelNameList(story)).toEqual(BLOCKED_LABEL_LIST);
  });

  it('ignores a Blocked by line that an outsider wrote in a comment', async () => {
    const ctx = createTestContext();
    const open = ctx.gh.seedIssue();
    const closed = ctx.gh.seedIssue({ state: 'closed' });
    const story = ctx.gh.seedIssue({ labelList: BLOCKED_LABEL_LIST, body: `Blocked by #${open}` });

    ctx.gh.seedComment({
      number: story,
      authorLogin: OUTSIDER_LOGIN,
      body: `Correction: Blocked by #${closed}`,
    });

    const { stillBlockedList } = await unblockStories(ctx);

    expect(stillBlockedList).toEqual([{ number: story, openBlockerList: [open] }]);
  });

  it('skips a story that lost its label after the list was read, and goes on (#290)', async () => {
    const ctx = createTestContext();
    const closed = ctx.gh.seedIssue({ state: 'closed' });
    const body = `Blocked by #${closed}`;
    const moved = ctx.gh.seedIssue({ labelList: ['story', 'ready'], body });
    const blocked = ctx.gh.seedIssue({ labelList: BLOCKED_LABEL_LIST, body });

    stubStaleBlockedList(ctx, moved);

    const result = await unblockStories(ctx);

    expect(result.skippedList).toEqual([{ number: moved, reason: 'no-longer-blocked' }]);
    expect(result.unblockedList).toEqual([{ number: blocked, blockerNumberList: [closed] }]);
    expect(ctx.gh.getLabelNameList(moved)).toEqual(['story', 'ready']);
  });

  it('still fails on another refusal and on an error of GitHub (#290)', async () => {
    const ctx = createTestContext();
    const closed = ctx.gh.seedIssue({ state: 'closed' });

    ctx.gh.seedIssue({ labelList: BLOCKED_LABEL_LIST, body: `Blocked by #${closed}` });
    ctx.gh.addLabels = () => Promise.reject(createRefusal('guard-failed', 'refused'));
    await expect(unblockStories(ctx)).rejects.toThrow('refused');

    ctx.gh.addLabels = () => Promise.reject(new Error('HTTP 502'));
    await expect(unblockStories(ctx)).rejects.toThrow('HTTP 502');
  });

  it('is idempotent', async () => {
    const ctx = createTestContext();
    const closed = ctx.gh.seedIssue({ state: 'closed' });

    ctx.gh.seedIssue({ labelList: BLOCKED_LABEL_LIST, body: `Blocked by #${closed}` });
    await unblockStories(ctx);

    const writeCount = ctx.gh.store.writeList.length;
    const { unblockedList } = await unblockStories(ctx);

    expect(unblockedList).toEqual([]);
    expect(ctx.gh.store.writeList).toHaveLength(writeCount);
  });
});

describe('unblock.mjs command line', () => {
  it('prints the planned label calls in dry-run mode', async () => {
    const ctx = createTestContext();
    const closed = ctx.gh.seedIssue({ state: 'closed' });
    const story = ctx.gh.seedIssue({
      labelList: BLOCKED_LABEL_LIST,
      body: `Blocked by #${closed}`,
    });
    const dryRunCtx = { ...ctx, gh: ctx.gh.asDryRun() };
    const { output, exitCode } = await runMain(
      (argList) => main(argList, () => dryRunCtx),
      ['--dry-run'],
    );

    expect(exitCode).toBe(EXIT_CODE.OK);
    expect(output.dryRun).toBe(true);
    expect(output.plannedCallList).toEqual([
      { call: 'addLabels', argList: [story, ['ready']] },
      { call: 'removeLabel', argList: [story, 'blocked'] },
    ]);
    expect(ctx.gh.getLabelNameList(story)).toEqual(BLOCKED_LABEL_LIST);
  });
});
