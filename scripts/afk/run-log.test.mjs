import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import {
  appendLogEntry,
  getLogFilePath,
  readLogEntryList,
  sumDailyCost,
  sumItemCost,
} from './run-log.mjs';

const rootList = [];

afterEach(() => {
  for (const root of rootList.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

const createLogDir = () => {
  const root = mkdtempSync(join(tmpdir(), 'afk-log-'));

  rootList.push(root);

  return join(root, 'logs');
};

describe('run log', () => {
  it('appends one JSON line per entry to the agent file, creating the directory', () => {
    const logDir = createLogDir();

    appendLogEntry(logDir, 'team-lead-1', { item: 4, costUsd: 1.5 });
    appendLogEntry(logDir, 'team-lead-1', { item: 4, costUsd: 0 });

    expect(readFileSync(getLogFilePath(logDir, 'team-lead-1'), 'utf8')).toBe(
      '{"item":4,"costUsd":1.5}\n{"item":4,"costUsd":0}\n',
    );
  });

  it('reads the entries of every runner and skips broken lines and other files', () => {
    const logDir = createLogDir();

    appendLogEntry(logDir, 'team-lead-1', { item: 1 });
    appendLogEntry(logDir, 'code-reviewer-1', { item: 2 });
    writeFileSync(join(logDir, 'team-lead-2.jsonl'), '{"item":3}\nnot json\n\n42\n');
    writeFileSync(join(logDir, 'notes.txt'), '{"item":9}\n');

    expect(readLogEntryList(logDir)).toEqual([{ item: 2 }, { item: 1 }, { item: 3 }]);
  });

  it('returns no entries when the log directory does not exist', () => {
    const missingDir = join(createLogDir(), 'missing');

    expect(readLogEntryList(missingDir)).toEqual([]);
  });
});

describe('cost sums', () => {
  const entryList = [
    { at: '2026-12-20T00:10:00.000Z', item: 4, costUsd: 10 },
    { at: '2026-12-20T23:50:00.000Z', item: 5, costUsd: 2.5 },
    { at: '2026-12-19T23:59:59.000Z', item: 4, costUsd: 100 },
    { at: '2026-12-20T12:00:00.000Z', item: 4, costUsd: 'oops' },
    { at: '2026-12-20T12:00:00.000Z', item: null, costUsd: 0 },
  ];

  it('sums only the current UTC day across all runners', () => {
    expect(sumDailyCost(entryList, new Date('2026-12-20T15:00:00.000Z'))).toBe(12.5);
  });

  it('sums every logged tick of one item, whatever the day', () => {
    expect(sumItemCost(entryList, 4)).toBe(110);
    expect(sumItemCost(entryList, 6)).toBe(0);
  });

  it('counts from the last cap stop of the same item only (T-130)', () => {
    const stopAt = '2026-12-20T12:00:00.000Z';
    const stoppedEntryList = [
      { at: '2026-12-20T13:00:00.000Z', item: 4, costUsd: 1 },
      { at: '2026-12-20T11:00:00.000Z', item: 4, costUsd: 20 },
      { at: stopAt, item: 4, costUsd: 0.5, storyCapReached: true },
      { at: '2026-12-20T10:00:00.000Z', item: 4, costUsd: 30, storyCapReached: true },
      { at: '2026-12-20T14:00:00.000Z', item: 5, costUsd: 0, storyCapReached: true },
    ];

    expect(sumItemCost(stoppedEntryList, 4, { startsAtCapStop: true })).toBe(1);
    expect(sumItemCost(stoppedEntryList, 4)).toBe(51.5);
  });

  it('counts an entry without a time until the story stopped at its cap', () => {
    const undatedEntryList = [
      { item: 4, costUsd: 3 },
      { item: 5, storyCapReached: true, costUsd: 2 },
    ];

    expect(sumItemCost(undatedEntryList, 4, { startsAtCapStop: true })).toBe(3);
    expect(sumItemCost(undatedEntryList, 5, { startsAtCapStop: true })).toBe(2);
  });
});
