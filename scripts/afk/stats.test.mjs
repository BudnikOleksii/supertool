import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { appendLogEntry } from './run-log.mjs';
import { main } from './stats.mjs';
import {
  createAnswerRow,
  createCostRow,
  createDeniedRowList,
  PRIVATE_TEXT_LIST,
  seedTranscript,
} from './testing/transcripts.mjs';
import { getProjectDir, readRecordList } from './usage-store.mjs';

const rootList = [];

afterEach(() => {
  for (const root of rootList.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

const createCtx = () => {
  const root = mkdtempSync(join(tmpdir(), 'afk-stats-'));

  rootList.push(root);

  return {
    root,
    mainRoot: join(root, 'repo'),
    logDir: join(root, 'logs'),
    statsDir: join(root, 'stats'),
    projectsDir: join(root, 'projects'),
    now: new Date('2026-12-28T12:00:00.000Z'),
    getWorktreePath: (agent) => join(root, 'repo', '.claude/worktrees', `afk-${agent}`),
  };
};

const LEAD = { role: 'team-lead', agent: 'team-lead-1', item: 7, model: null, costUsd: 0 };
const PAID = { model: 'claude-opus-5-6', costUsd: 3, durationMs: 600_000 };
const HUMAN_WAIT = { ...LEAD, phase: 'gate', directive: 'AFK-NEXT: human PR #9 waits on a human' };

// One hour from the claim to the end of the merge, with 30 minutes of ticks in it.
const ENTRY_LIST = [
  { ...LEAD, ...PAID, at: '2026-12-28T10:00:00.000Z', phase: null, sessionId: 'claim' },
  { ...LEAD, ...PAID, at: '2026-12-28T10:10:00.000Z', phase: 'fix', sessionId: 'fix' },
  { ...HUMAN_WAIT, at: '2026-12-28T10:30:00.000Z', durationMs: 0, gates: { pr: 9 } },
  { ...HUMAN_WAIT, at: '2026-12-28T10:33:00.000Z', durationMs: 0, gates: { pr: 9 } },
  {
    ...LEAD,
    at: '2026-12-28T10:55:00.000Z',
    phase: 'merge',
    durationMs: 300_000,
    merge: { pr: 9 },
  },
];
const REVIEW_ENTRY = {
  ...PAID,
  role: 'code-reviewer',
  agent: 'code-reviewer-1',
  item: 9,
  phase: null,
  // Runs together with the fix tick for 5 minutes.
  at: '2026-12-28T10:15:00.000Z',
  sessionId: 'review',
  costUsd: 1,
};

const seedPeriod = async (ctx) => {
  const leadDir = getProjectDir(ctx.projectsDir, ctx.getWorktreePath('team-lead-1'));

  for (const entry of ENTRY_LIST) {
    appendLogEntry(ctx.logDir, 'team-lead-1', entry);
  }

  appendLogEntry(ctx.logDir, 'code-reviewer-1', REVIEW_ENTRY);
  seedTranscript(leadDir, {
    sessionId: 'fix',
    rowList: [createCostRow(), ...createDeniedRowList()],
    subagentList: [
      {
        type: 'afk-implementer',
        rowList: [createAnswerRow({ usage: { input_tokens: 25, output_tokens: 140 } })],
      },
    ],
  });
  seedTranscript(getProjectDir(ctx.projectsDir, ctx.mainRoot), {
    sessionId: 'mine',
    rowList: [createCostRow({ totalCostUSD: 77 }), ...createDeniedRowList({ name: 'Write' })],
  });
  await main(['collect'], () => ctx);
};

const runReport = async (ctx, argList = ['report']) => {
  const { output } = await main(argList, () => ctx);

  return output;
};

const writeSnapshot = async (ctx) => {
  const out = join(ctx.root, 'snapshot.md');

  await main(['snapshot', '--out', out], () => ctx);

  return readFileSync(out, 'utf8');
};

describe('afk:stats report', () => {
  it('adds up the ticks by role, phase and model', async () => {
    const ctx = createCtx();

    await seedPeriod(ctx);

    const text = await runReport(ctx);

    expect(text).toContain('Ticks from 2026-12-28 to 2026-12-28: 3, 7.00 USD.');
    expect(text).toContain(
      '| team-lead | claim | claude-opus-5-6 | 1 | 3.00 | 43 % | 3.00 | 10.0 |',
    );
    expect(text).toContain('| code-reviewer | review | claude-opus-5-6 | 1 | 1.00 | 14 % |');
  });

  it('marks the cost of a subagent as an estimate', async () => {
    const ctx = createCtx();

    await seedPeriod(ctx);

    expect(await runReport(ctx)).toContain('| afk-implementer | claude-opus-5-6 | 1 | ~ 1.50 |');
  });

  it('marks a cost that no tick reported as unknown', async () => {
    const ctx = createCtx();

    appendLogEntry(ctx.logDir, 'team-lead-1', { ...ENTRY_LIST[1], costUnknown: true });

    expect(await runReport(ctx)).toContain('| fix | claude-opus-5-6 | 1 | ? 3.00 |');
  });

  it.each([
    // The models of a tick have their own cost, also when the tick gave no result.
    { mark: '?', modelCost: '3.00', entryFieldMap: { costUnknown: true }, costFieldMap: {} },
    {
      mark: '~',
      modelCost: '~ 3.00',
      entryFieldMap: {},
      costFieldMap: { hasUnknownModelCost: true },
    },
  ])('marks such a cost with $mark in every table', async (caseMap) => {
    const { mark, modelCost, entryFieldMap, costFieldMap } = caseMap;
    const ctx = createCtx();
    const leadDir = getProjectDir(ctx.projectsDir, ctx.getWorktreePath('team-lead-1'));

    appendLogEntry(ctx.logDir, 'team-lead-1', { ...ENTRY_LIST[1], ...entryFieldMap });
    seedTranscript(leadDir, { sessionId: 'fix', rowList: [createCostRow(costFieldMap)] });
    await main(['collect'], () => ctx);

    const text = await writeSnapshot(ctx);
    // The header, then the tables by phase, model and story, and the baseline.
    const cellList = [
      `: 1, ${mark} 3.00 USD.`,
      `| 1 | ${mark} 3.00 | 100 % | ${mark} 3.00 |`,
      `| claude-opus-5-6 | ${modelCost} | 0.00 |`,
      `| #7 | — | ${mark} 3.00 |`,
      `| 1.92 | ${mark} 3.00 | +56 % |`,
    ];

    expect(cellList.filter((cell) => !text.includes(cell))).toEqual([]);
  });

  it('counts the review, the fix rounds, one stop per reason and the working time of a story', async () => {
    const ctx = createCtx();

    await seedPeriod(ctx);

    expect(await runReport(ctx)).toContain('| #7 | #9 | 6.00 | 1.00 | 1 | 1 | 1.0 | 50 % |');
  });

  it('shows the denied programs and the sessions outside the runner', async () => {
    const ctx = createCtx();

    await seedPeriod(ctx);

    const text = await runReport(ctx);

    expect(text).toContain('| Bash | rm | 1 |');
    expect(text).toContain('| 2026-12-28 | interactive | 1 | 77.00 | 0 |');
  });

  it('limits the period to the last days', async () => {
    const ctx = createCtx();

    await seedPeriod(ctx);
    ctx.now = new Date('2026-12-29T12:00:00.000Z');

    expect(await runReport(ctx, ['report', '--days', '1'])).toContain(': 0, 0.00 USD.');
    expect(await runReport(ctx, ['report', '--days', '2'])).toContain(': 3, 7.00 USD.');
  });

  it('shows one story with the reason of each stop', async () => {
    const ctx = createCtx();

    await seedPeriod(ctx);

    const text = await runReport(ctx, ['report', '--story', '7']);

    expect(text).toContain('# AI usage of story #7');
    expect(text).toContain('| 2026-12-28T10:30:00.000Z | gate | PR #9 waits on a human |');
    expect(text).not.toContain('77.00');
  });

  it('refuses a story without a paid tick', async () => {
    const ctx = createCtx();

    await expect(runReport(ctx, ['report', '--story', '8'])).rejects.toMatchObject({
      code: 'no-such-story',
    });
  });
});

describe('afk:stats snapshot', () => {
  it('compares each phase with 2026-12-21 and leaves the other sessions out', async () => {
    const ctx = createCtx();

    await seedPeriod(ctx);

    const text = await writeSnapshot(ctx);

    expect(text).toContain(
      '| fix | claude-fable-5-2 | claude-opus-5-6 | 1.92 | 3.00 | +56 % | 6.3 | 10.0 | 1 |',
    );
    expect(text).not.toContain('77.00');
    expect(text).not.toContain('interactive');
  });

  it('does not compare the ticks of 2026-12-21 with themselves', async () => {
    const ctx = createCtx();

    appendLogEntry(ctx.logDir, 'team-lead-1', {
      ...ENTRY_LIST[1],
      at: '2026-12-21T14:18:00.000Z',
    });

    expect(await writeSnapshot(ctx)).not.toContain('| fix | claude-fable-5-2 |');
  });

  it('keeps every private text out of the store, the report and the snapshot', async () => {
    const ctx = createCtx();

    await seedPeriod(ctx);

    const recordList = readRecordList(ctx.statsDir);
    const text = [JSON.stringify(recordList), await runReport(ctx), await writeSnapshot(ctx)].join(
      '\n',
    );

    expect(recordList.map(({ id }) => id)).toEqual(expect.arrayContaining(['fix', 'mine']));

    for (const privateText of PRIVATE_TEXT_LIST) {
      expect(text).not.toContain(privateText);
    }
  });
});

describe('afk:stats usage', () => {
  it.each([
    [[]],
    [['other']],
    [['snapshot']],
    [['report', '--out', 'x']],
    [['collect', '--story', '7']],
    [['report', '--days', 'x']],
  ])('refuses %j', async (argList) => {
    await expect(main(argList, createCtx)).rejects.toMatchObject({ code: 'usage' });
  });
});
