import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  appendLogEntry,
  getLogFilePath,
  readLogEntryList,
  sumDailyCost,
  sumItemCost,
} from './run-log.mjs';

describe('run log', () => {
  let logDir;

  beforeEach(() => {
    logDir = join(mkdtempSync(join(tmpdir(), 'afk-log-')), 'logs');
  });

  afterEach(() => {
    rmSync(join(logDir, '..'), { recursive: true, force: true });
  });

  it('appends one JSON line per entry to the agent file, creating the directory', () => {
    appendLogEntry(logDir, 'team-lead-1', { item: 4, costUsd: 1.5 });
    appendLogEntry(logDir, 'team-lead-1', { item: 4, costUsd: 0 });

    expect(readFileSync(getLogFilePath(logDir, 'team-lead-1'), 'utf8')).toBe(
      '{"item":4,"costUsd":1.5}\n{"item":4,"costUsd":0}\n',
    );
  });

  it('reads the entries of every runner and skips broken lines and other files', () => {
    appendLogEntry(logDir, 'team-lead-1', { item: 1 });
    appendLogEntry(logDir, 'code-reviewer-1', { item: 2 });
    writeFileSync(join(logDir, 'team-lead-2.jsonl'), '{"item":3}\nnot json\n\n42\n');
    writeFileSync(join(logDir, 'notes.txt'), '{"item":9}\n');

    expect(readLogEntryList(logDir)).toEqual([{ item: 2 }, { item: 1 }, { item: 3 }]);
  });

  it('returns no entries when the log directory does not exist', () => {
    expect(readLogEntryList(join(logDir, 'missing'))).toEqual([]);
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
});
