import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { countDenials, readSessionUsage, toModelUsageList } from './session-usage.mjs';
import {
  createAnswerRow,
  createCostRow,
  createDeniedRowList,
  PRIVATE_TEXT_LIST,
  seedTranscript,
} from './testing/transcripts.mjs';

const rootList = [];

afterEach(() => {
  for (const root of rootList.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

const readSeeded = (options) => {
  const projectDir = mkdtempSync(join(tmpdir(), 'afk-usage-'));

  rootList.push(projectDir);
  seedTranscript(projectDir, options);

  return readSessionUsage({ projectDir, sessionId: 'session-1' });
};

// The whole session weighs 100 + 200 * 5 + 1000 * 0.05 + 80 * 1.25 + 100 * 2 = 1450.
const HALF_USAGE = { input_tokens: 25, output_tokens: 140 };

describe('session usage', () => {
  it('reads the cost and the tokens of each model from the cost row', () => {
    const usage = readSeeded();

    expect(usage).toMatchObject({ costUsd: 3, durationMs: 60_000, deniedList: [] });
    expect(usage.modelList).toEqual([
      {
        model: 'claude-opus-5-6',
        inputTokens: 100,
        outputTokens: 200,
        cacheReadTokens: 1000,
        cacheWriteShortTokens: 80,
        cacheWriteLongTokens: 100,
        costUsd: 3,
      },
    ]);
  });

  it('uses the last cost row of a session that was continued', () => {
    const usage = readSeeded({ rowList: [createCostRow(), createCostRow({ totalCostUSD: 7 })] });

    expect(usage.costUsd).toBe(7);
  });

  it('gives a subagent its share of the cost of the model by weighted tokens', () => {
    const { subagentList } = readSeeded({
      subagentList: [
        {
          type: 'afk-implementer',
          rowList: [
            createAnswerRow({ at: '2026-12-28T10:01:00.000Z', usage: { output_tokens: 1 } }),
            createAnswerRow({ at: '2026-12-28T10:02:00.000Z', usage: HALF_USAGE }),
          ],
        },
      ],
    });

    expect(subagentList).toEqual([
      expect.objectContaining({
        type: 'afk-implementer',
        model: 'claude-opus-5-6',
        outputTokens: 140,
        durationMs: 120_000,
        costUsd: 1.5,
      }),
    ]);
  });

  it('leaves the cost of a subagent open when its model has no cost', () => {
    const { subagentList } = readSeeded({
      rowList: [],
      subagentList: [{ type: 'Explore', rowList: [createAnswerRow({ usage: HALF_USAGE })] }],
    });

    expect(subagentList).toEqual([expect.objectContaining({ type: 'Explore', costUsd: null })]);
  });

  it('keeps a subagent it cannot read, with an unknown cost', () => {
    const { subagentList } = readSeeded({ subagentList: [{ type: 'Explore', rowList: [] }] });

    expect(subagentList).toEqual([
      expect.objectContaining({ type: 'Explore', model: 'unknown', costUsd: null }),
    ]);
  });

  it('counts the denied calls of the session and of its subagents by the program', () => {
    const { deniedList } = readSeeded({
      rowList: createDeniedRowList(),
      subagentList: [
        { type: 'afk-implementer', rowList: createDeniedRowList({ id: 'tool-2' }) },
        { type: 'afk-reviewer', rowList: createDeniedRowList({ id: 'tool-3', name: 'Write' }) },
      ],
    });

    expect(deniedList).toEqual([
      { tool: 'Bash', program: 'rm', count: 2 },
      { tool: 'Write', program: null, count: 1 },
    ]);
  });

  it('never returns a prompt, an answer, a command, a path or a secret', () => {
    const text = JSON.stringify(
      readSeeded({
        rowList: [createCostRow(), ...createDeniedRowList()],
        subagentList: [
          {
            type: PRIVATE_TEXT_LIST[1],
            rowList: createDeniedRowList({ command: PRIVATE_TEXT_LIST[0] }),
          },
        ],
      }),
    );

    for (const privateText of PRIVATE_TEXT_LIST) {
      expect(text).not.toContain(privateText);
    }
  });

  it('is null without a transcript', () => {
    expect(readSessionUsage({ projectDir: '/no/such/dir', sessionId: 'session-1' })).toBeNull();
  });

  it('skips the lines and the rows it does not know', () => {
    const projectDir = mkdtempSync(join(tmpdir(), 'afk-usage-'));

    rootList.push(projectDir);
    writeFileSync(
      join(projectDir, 'session-1.jsonl'),
      '{"type":"cost-state"\n"cost-state"\n{"type":"assistant"}\n{"type":"cost-state"}\n',
    );

    expect(readSessionUsage({ projectDir, sessionId: 'session-1' })).toMatchObject({
      costUsd: null,
      modelList: [],
      subagentList: [],
      deniedList: [],
    });
  });
});

describe('the names of the store', () => {
  it.each([
    ['claude-opus-5-6[1m]', 'claude-opus-5-6[1m]'],
    ['a name with spaces', 'unknown'],
  ])('stores the model %s as %s', (name, model) => {
    expect(toModelUsageList({ [name]: { costUSD: 1 } })).toEqual([
      expect.objectContaining({ model }),
    ]);
  });

  it.each([
    ['gh pr edit 5', 'gh'],
    ['A=1 B=2 /usr/bin/git push', 'git'],
    ['my-secret-tool --token x', 'other'],
    [undefined, 'other'],
  ])('names the program of %s as %s', (command, program) => {
    expect(countDenials([{ name: 'Bash', input: { command } }])).toEqual([
      { tool: 'Bash', program, count: 1 },
    ]);
  });
});
