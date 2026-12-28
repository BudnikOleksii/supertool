import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { HUNT_BUG_LIMIT, main } from './bugs.mjs';
import { EXIT_CODE, runMain } from './cli.mjs';
import { parseStoryItemList } from './requirements.mjs';
import { createTestContext } from './testing/fixtures.mjs';

const SECRET = 'ghp_0123456789abcdefghijklmnop';
const TITLE = 'The form keeps the old amount';
const REPORT = `## Steps

1. Open the form.

## Expected

The field is empty.

## Actual

The old amount is there. Token: ${SECRET}

## Behaviour

1. The form opens with an empty amount.
`;

const rootList = [];

afterEach(() => {
  for (const root of rootList.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

const writeReport = (text) => {
  const root = mkdtempSync(join(tmpdir(), 'afk-bugs-'));
  const filePath = join(root, 'bug.md');

  rootList.push(root);
  writeFileSync(filePath, text);

  return filePath;
};

const runFile = (ctx, { title = TITLE, report = REPORT, agent = 'bug-hunter-1' } = {}) =>
  runMain(
    (argList) => main(argList, () => ctx),
    ['file', '--agent', agent, '--title', title, '--body-file', writeReport(report)],
  );

const listBugNumbers = async (ctx) => {
  const issueList = await ctx.gh.listIssues({ labelList: ['bug'] });

  return issueList.map(({ number }) => number);
};

describe('afk:bugs file', () => {
  it('creates a story that is a bug, without "ready" and without the secret', async () => {
    const ctx = createTestContext();
    const { output } = await runFile(ctx);
    const issue = await ctx.gh.getIssue(output.number);

    expect(issue.title).toBe(TITLE);
    expect(issue.labels.map(({ name }) => name)).toEqual(['bug', 'story']);
    expect(issue.body).toMatch(/^<!-- afk:role=bug-hunter agent=bug-hunter-1 kind=bug -->\n/);
    expect(issue.body).not.toContain(SECRET);
  });

  it('asks for a test that fails without the fix', async () => {
    const ctx = createTestContext();
    const { output } = await runFile(ctx);
    const { body } = await ctx.gh.getIssue(output.number);
    const itemList = parseStoryItemList(body);

    expect(itemList.map(({ id }) => id)).toEqual(['B1', 'A1', 'A2']);
    expect(itemList[1].text).toMatch(/fails without the fix and passes with it/);
  });

  it.each(['Steps', 'Expected', 'Actual', 'Behaviour'])(
    'refuses a report without "%s"',
    async (name) => {
      const ctx = createTestContext();
      const { output, exitCode } = await runFile(ctx, {
        report: REPORT.replace(`## ${name}`, '## Other'),
      });

      expect(exitCode).toBe(EXIT_CODE.REFUSED);
      expect(output.error.details.problemList[0]).toContain(`"## ${name}"`);
      expect(await listBugNumbers(ctx)).toEqual([]);
    },
  );

  it('refuses a behaviour that is not a list, and criteria of its own', async () => {
    const report = REPORT.replace('1. The form opens', 'The form opens');
    const { output } = await runFile(createTestContext(), {
      report: `${report}\n## Acceptance criteria\n\n1. Mine.\n`,
    });

    expect(output.error.details.problemList).toHaveLength(2);
  });

  it('refuses a report whose open code fence would swallow the criteria', async () => {
    const { output } = await runFile(createTestContext(), { report: `${REPORT}\n\`\`\`\nlog` });

    expect(output.error.details.problemList).toEqual(['a code fence is not closed']);
  });

  it('refuses criteria under any heading that a story reads', async () => {
    const { output } = await runFile(createTestContext(), {
      report: `${REPORT}\n## acceptance criteria (draft)\n\n1. Mine.\n`,
    });

    expect(output.error.details.problemList).toEqual([
      '"## Acceptance criteria" is added by the script',
    ]);
  });

  it.each(['open', 'closed'])('refuses the title of a bug that is %s', async (state) => {
    const ctx = createTestContext();
    const number = ctx.gh.seedIssue({
      title: `${TITLE.toUpperCase()}.`,
      labelList: ['bug'],
      state,
    });
    const { output, exitCode } = await runFile(ctx);

    expect(exitCode).toBe(EXIT_CODE.REFUSED);
    expect(output.error).toMatchObject({ code: 'known-bug', details: { number } });
  });

  it('files at most three bugs per hunt, and more in the next one', async () => {
    const ctx = createTestContext();

    for (let index = 0; index < HUNT_BUG_LIMIT; index += 1) {
      await runFile(ctx, { title: `Bug ${index}` });
    }

    const { output } = await runFile(ctx, { title: 'One too many' });

    expect(output.error.code).toBe('hunt-limit');
    ctx.clock.advanceMinutes(121);
    expect(await runFile(ctx, { title: 'The next hunt' })).toMatchObject({ output: { ok: true } });
  });

  it('refuses a bug at the limit of open bugs', async () => {
    const ctx = createTestContext();

    for (let index = 0; index < ctx.config.backpressure.bugs; index += 1) {
      ctx.gh.seedIssue({ title: `Bug ${index}`, labelList: ['bug'] });
    }

    const { output } = await runFile(ctx);

    expect(output.error.code).toBe('too-many-open-bugs');
  });

  it('refuses another role', async () => {
    const { exitCode } = await runFile(createTestContext(), { agent: 'team-lead-1' });

    expect(exitCode).toBe(EXIT_CODE.USAGE);
  });
});

describe('afk:bugs file: the text of a report', () => {
  it('redacts the title too, and counts both', async () => {
    const ctx = createTestContext();
    const { output } = await runFile(ctx, { title: `${TITLE} ${SECRET}` });
    const { title } = await ctx.gh.getIssue(output.number);

    expect(title).toContain(TITLE);
    expect(title).not.toContain(SECRET);
    expect(output.redactionCount).toBe(2);
  });

  it('takes a report with Windows line ends and blank lines with spaces', async () => {
    const report = REPORT.replaceAll('\n\n', '\n  \n').replaceAll('\n', '\r\n');
    const { exitCode } = await runFile(createTestContext(), { report });

    expect(exitCode).toBe(EXIT_CODE.OK);
  });
});

describe('afk:bugs list', () => {
  it('prints open and closed bugs, and no pull request', async () => {
    const ctx = createTestContext();
    const open = ctx.gh.seedIssue({ title: 'A', labelList: ['bug'] });
    const closed = ctx.gh.seedIssue({ title: 'B', labelList: ['bug'], state: 'closed' });

    ctx.gh.seedPull({ labelList: ['bug'] });
    ctx.gh.seedIssue({ labelList: ['story'] });

    const { output } = await runMain((argList) => main(argList, () => ctx), ['list']);

    expect(output.bugList).toEqual([
      { number: open, title: 'A', state: 'open' },
      { number: closed, title: 'B', state: 'closed' },
    ]);
  });

  it.each([[[]], [['drop']], [['list', '7']], [['file']]])('refuses %j', async (argList) => {
    const { exitCode } = await runMain((list) => main(list, createTestContext), argList);

    expect(exitCode).toBe(EXIT_CODE.USAGE);
  });
});
