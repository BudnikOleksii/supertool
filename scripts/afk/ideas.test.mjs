import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { EXIT_CODE, runMain } from './cli.mjs';
import { main } from './ideas.mjs';
import { createTestContext } from './testing/fixtures.mjs';

const SECRET = 'ghp_0123456789abcdefghijklmnop';
const TITLE = 'Show the balance after each transaction';
const EVIDENCE = '`apps/money-tracker/src/app/page.tsx:10` shows no balance.';
const IDEA = `## Problem

Nobody sees the balance. Token: ${SECRET}

## Hypothesis

A running balance answers it.

## Evidence

${EVIDENCE}

## Differs from

No idea is close.

## Size

S

## Success metric

The balance is visible without a click.
`;
const OLD_DATE = '2020-01-01T00:00:00Z';
const rootList = [];

afterEach(() => {
  for (const root of rootList.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

const writeBody = (text) => {
  const root = mkdtempSync(join(tmpdir(), 'afk-ideas-'));
  const filePath = join(root, 'body.md');

  rootList.push(root);
  writeFileSync(filePath, text);

  return filePath;
};

const run = (ctx, argList) => runMain((list) => main(list, () => ctx), argList);

const runFile = (ctx, { title = TITLE, idea = IDEA, area = 'ux', agent = 'researcher-1' } = {}) =>
  run(ctx, [
    'file',
    '--agent',
    agent,
    '--area',
    area,
    '--title',
    title,
    '--body-file',
    writeBody(idea),
  ]);

const runReview = (ctx, { number, verdict = 'worth', extraList = [], body = 'Fine.' }) =>
  run(ctx, [
    'review',
    String(number),
    '--agent',
    'concept-reviewer-1',
    '--verdict',
    verdict,
    '--body-file',
    writeBody(body),
    ...extraList,
  ]);

const getErrorCode = async (resultPromise) => {
  const { output } = await resultPromise;

  return output.error.code;
};

const getExitCode = async (resultPromise) => {
  const { exitCode } = await resultPromise;

  return exitCode;
};

const getNextArea = async (ctx) => {
  const { output } = await run(ctx, ['list']);

  return output.nextArea;
};

const readIdea = async (ctx, number) => {
  const { state } = await ctx.gh.getIssue(number);
  const commentList = await ctx.gh.listComments(number);

  return {
    state,
    commentCount: commentList.length,
    labelNameList: ctx.gh.getLabelNameList(number),
  };
};

const seedIdea = (ctx, { area, labelList = ['idea', 'propose'], ...fieldMap } = {}) =>
  ctx.gh.seedIssue({
    labelList,
    body: `<!-- afk:role=researcher agent=researcher-1 kind=idea area=${area ?? 'ux'} -->\n`,
    ...fieldMap,
  });

describe('afk:ideas list', () => {
  it('picks the area with the fewest fresh ideas and lists the closed ones too', async () => {
    const ctx = createTestContext();

    seedIdea(ctx, { area: 'ux' });
    seedIdea(ctx, { area: 'accessibility', state: 'closed' });
    const old = seedIdea(ctx, { area: 'performance', state: 'closed', createdAt: OLD_DATE });
    const { output } = await run(ctx, ['list']);

    expect(output.nextArea).toBe('performance');
    expect(output.areaList.slice(0, 3).map(({ freshCount }) => freshCount)).toEqual([1, 1, 0]);
    expect(output.ideaList.map(({ number }) => number)).toContain(old);
  });

  it('counts an old idea that is still open, and takes the first area on a tie', async () => {
    const ctx = createTestContext();

    expect(await getNextArea(ctx)).toBe('ux');

    seedIdea(ctx, { area: 'ux', createdAt: OLD_DATE });

    expect(await getNextArea(ctx)).toBe('accessibility');
  });

  it('believes no marker of an outsider', async () => {
    const ctx = createTestContext();

    seedIdea(ctx, { area: 'ux', authorLogin: 'mallory' });
    const { output } = await run(ctx, ['list']);

    expect(output.nextArea).toBe('ux');
    expect(output.ideaList[0].area).toBeNull();
  });
});

describe('afk:ideas file', () => {
  it('creates a proposed idea with its area and without the secret', async () => {
    const ctx = createTestContext();
    const { output } = await runFile(ctx);
    const issue = await ctx.gh.getIssue(output.number);

    expect(ctx.gh.getLabelNameList(output.number)).toEqual(['idea', 'propose']);
    expect(issue.body).toMatch(
      /^<!-- afk:role=researcher agent=researcher-1 kind=idea area=ux -->\n/,
    );
    expect(issue.body).not.toContain(SECRET);
  });

  it('redacts the title too', async () => {
    const ctx = createTestContext();
    const { output } = await runFile(ctx, { title: `${TITLE} ${SECRET}` });
    const { title } = await ctx.gh.getIssue(output.number);

    expect(title).toContain(TITLE);
    expect(title).not.toContain(SECRET);
    expect(output.redactionCount).toBe(2);
  });

  it.each(['Problem', 'Hypothesis', 'Evidence', 'Differs from', 'Size', 'Success metric'])(
    'refuses an idea without "%s"',
    async (name) => {
      const { output, exitCode } = await runFile(createTestContext(), {
        idea: IDEA.replace(`## ${name}`, '## Other'),
      });

      expect(exitCode).toBe(EXIT_CODE.REFUSED);
      expect(output.error.details.problemList).toEqual([`"## ${name}" is missing or empty`]);
    },
  );

  it('refuses evidence without a source, also when another section has one', async () => {
    const { output } = await runFile(createTestContext(), {
      idea: IDEA.replace(EVIDENCE, 'Everybody knows it.').replace(
        'No idea is close.',
        'https://example.com',
      ),
    });

    expect(output.error.code).toBe('incomplete-report');
    expect(output.error.details.problemList[0]).toContain('names no link and no file');
  });

  it('takes a link as evidence', async () => {
    const { exitCode } = await runFile(createTestContext(), {
      idea: IDEA.replace(EVIDENCE, 'See https://example.com/a.'),
    });

    expect(exitCode).toBe(EXIT_CODE.OK);
  });

  it('refuses the title of a closed idea', async () => {
    const ctx = createTestContext();

    seedIdea(ctx, { title: `${TITLE}!`, state: 'closed' });

    expect(await getErrorCode(runFile(ctx))).toBe('known-idea');
  });

  it('refuses an idea at the limit, and an approved concept takes no place', async () => {
    const ctx = createTestContext();
    const { ideas } = ctx.config.backpressure;

    for (let count = 1; count < ideas; count += 1) {
      seedIdea(ctx);
    }

    seedIdea(ctx, { labelList: ['idea', 'initial concept', 'in discovery'] });
    seedIdea(ctx, { labelList: ['idea', 'initial concept', 'approved concept'] });

    const first = await runFile(ctx);
    const second = runFile(ctx, { title: 'Another' });

    expect(first.exitCode).toBe(EXIT_CODE.OK);
    expect(await getErrorCode(second)).toBe('too-many-open-ideas');
  });

  it.each([{ area: 'weather' }, { agent: 'bug-hunter-1' }, { title: '!' }])(
    'refuses %o as a wrong call',
    async (optionMap) => {
      const result = runFile(createTestContext(), optionMap);

      expect(await getExitCode(result)).toBe(EXIT_CODE.USAGE);
    },
  );
});

describe('afk:ideas review', () => {
  it.each(['worth', 'doubtful'])('hands an idea that is "%s" to the owner', async (verdict) => {
    const ctx = createTestContext();
    const number = seedIdea(ctx);

    await runReview(ctx, { number, verdict });

    const { state } = await ctx.gh.getIssue(number);
    const [comment] = await ctx.gh.listComments(number);

    expect(ctx.gh.getLabelNameList(number)).toEqual(['idea', 'initial concept']);
    expect(state).toBe('open');
    expect(comment.body).toContain(`kind=concept-review verdict=${verdict} -->`);
  });

  it('closes a duplicate as not planned and names the original', async () => {
    const ctx = createTestContext();
    const original = seedIdea(ctx, { state: 'closed' });
    const number = seedIdea(ctx);

    await runReview(ctx, {
      number,
      verdict: 'duplicate',
      extraList: ['--duplicate-of', String(original)],
    });

    const issue = await ctx.gh.getIssue(number);
    const [comment] = await ctx.gh.listComments(number);

    expect([issue.state, issue.state_reason]).toEqual(['closed', 'not_planned']);
    expect(comment.body).toContain(`duplicate of #${original}`);
  });

  it('refuses a newer idea, the idea itself and a plain issue as the original', async () => {
    const ctx = createTestContext();
    const plain = ctx.gh.seedIssue();
    const number = seedIdea(ctx);
    const newer = seedIdea(ctx);

    for (const duplicateOf of [plain, number, newer]) {
      const { output } = await runReview(ctx, {
        number,
        verdict: 'duplicate',
        extraList: ['--duplicate-of', String(duplicateOf)],
      });

      expect(output.error.code).toBe('not-an-older-idea');
    }

    expect(await ctx.gh.listComments(number)).toEqual([]);
  });

  it('finishes a review whose comment is there, without a second comment', async () => {
    const ctx = createTestContext();
    const number = seedIdea(ctx);

    ctx.gh.seedComment({
      number,
      body: '<!-- afk:role=concept-reviewer agent=concept-reviewer-1 kind=concept-review verdict=doubtful -->\nNo.',
    });
    const { output } = await runReview(ctx, { number, verdict: 'worth' });

    expect(output.verdict).toBe('doubtful');
    expect(await ctx.gh.listComments(number)).toHaveLength(1);
    expect(ctx.gh.getLabelNameList(number)).toEqual(['idea', 'initial concept']);
  });

  it('closes a duplicate whose comment is there, without a second comment', async () => {
    const ctx = createTestContext();
    const number = seedIdea(ctx);

    ctx.gh.seedComment({
      number,
      body: '<!-- afk:role=concept-reviewer agent=concept-reviewer-1 kind=concept-review verdict=duplicate duplicateOf=1 -->\nSame.',
    });
    await runReview(ctx, { number, verdict: 'worth' });

    expect(await readIdea(ctx, number)).toMatchObject({ state: 'closed', commentCount: 1 });
  });

  it('reviews a duplicate anew after the owner opened it again', async () => {
    const ctx = createTestContext();
    const original = seedIdea(ctx);
    const number = seedIdea(ctx);
    const extraList = ['--duplicate-of', String(original)];

    await runReview(ctx, { number, verdict: 'duplicate', extraList });
    ctx.clock.advanceMinutes(1);
    ctx.gh.seedReopened({ number });
    await runReview(ctx, { number, verdict: 'worth' });

    expect(await readIdea(ctx, number)).toEqual({
      state: 'open',
      commentCount: 2,
      labelNameList: ['idea', 'initial concept'],
    });
  });

  it('reviews an idea anew after the owner put "propose" back', async () => {
    const ctx = createTestContext();
    const number = seedIdea(ctx);

    await runReview(ctx, { number, verdict: 'doubtful' });
    ctx.clock.advanceMinutes(1);
    ctx.gh.seedLabel({ number, labelName: 'propose' });
    const { output } = await runReview(ctx, { number, verdict: 'worth' });

    expect(output.verdict).toBe('worth');
    expect(await ctx.gh.listComments(number)).toHaveLength(2);
  });

  it.each([
    { labelList: ['idea', 'initial concept'] },
    { state: 'closed' },
    { authorLogin: 'mallory' },
  ])('refuses an issue that waits for no review: %o', async (fieldMap) => {
    const ctx = createTestContext();
    const number = seedIdea(ctx, fieldMap);

    expect(await getErrorCode(runReview(ctx, { number }))).toBe('not-proposed');
  });

  it.each([
    { verdict: 'duplicate' },
    { verdict: 'worth', extraList: ['--duplicate-of', '1'] },
    { verdict: 'great' },
  ])('refuses %o as a wrong call', async (optionMap) => {
    const ctx = createTestContext();

    const review = runReview(ctx, { number: seedIdea(ctx), ...optionMap });

    expect(await getExitCode(review)).toBe(EXIT_CODE.USAGE);
  });
});

describe('a later round of the review', () => {
  it('refuses to call an idea a duplicate again after the owner opened it', async () => {
    const ctx = createTestContext();
    const original = seedIdea(ctx);
    const number = seedIdea(ctx);
    const extraList = ['--duplicate-of', String(original)];

    await runReview(ctx, { number, verdict: 'duplicate', extraList });
    ctx.clock.advanceMinutes(1);
    ctx.gh.seedReopened({ number });
    const { output } = await runReview(ctx, { number, verdict: 'duplicate', extraList });

    expect(output.error.code).toBe('opened-again');
    expect(await readIdea(ctx, number)).toMatchObject({
      state: 'open',
      commentCount: 1,
      labelNameList: ['idea', 'propose'],
    });
  });

  it('finds the start of the round when the case of the label differs', async () => {
    const ctx = createTestContext();
    const number = seedIdea(ctx);

    await runReview(ctx, { number, verdict: 'doubtful' });
    ctx.clock.advanceMinutes(1);
    ctx.gh.seedLabel({ number, labelName: 'Propose' });
    const { output } = await runReview(ctx, { number, verdict: 'worth' });

    expect(output.verdict).toBe('worth');
  });
});
