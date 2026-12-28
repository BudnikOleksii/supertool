import { mkdtempSync, readdirSync, rmSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { appendLogEntry } from './run-log.mjs';
import { createCostRow, createDeniedRowList, seedTranscript } from './testing/transcripts.mjs';
import { collectUsage, getProjectDir, readRecordList, recordTick } from './usage-store.mjs';

const NOW = new Date('2026-12-28T12:00:00.000Z');
const OLD_DATE_TEXT = '2026-09-01T10:00:00.000Z';
const rootList = [];

afterEach(() => {
  for (const root of rootList.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

const createStore = () => {
  const root = mkdtempSync(join(tmpdir(), 'afk-stats-'));
  const mainRoot = join(root, 'repo');
  const getWorktreePath = (agent) => join(mainRoot, '.claude/worktrees', `afk-${agent}`);
  const projectsDir = join(root, 'projects');

  rootList.push(root);

  return {
    mainRoot,
    projectsDir,
    getWorktreePath,
    now: NOW,
    logDir: join(root, 'logs'),
    statsDir: join(root, 'stats'),
    worktreePath: getWorktreePath('team-lead-1'),
    getProjectDir: (path) => getProjectDir(projectsDir, path),
  };
};

const createEntry = (fieldMap = {}) => ({
  at: '2026-12-28T10:00:00.000Z',
  role: 'team-lead',
  agent: 'team-lead-1',
  item: 7,
  phase: 'implement',
  model: 'claude-opus-5-6',
  costUsd: 3,
  durationMs: 60_000,
  directive: 'AFK-NEXT: human a private reason',
  sessionId: 'session-1',
  ...fieldMap,
});

const RESULT_USAGE = {
  modelUsage: { 'claude-opus-5-6': { inputTokens: 5, costUSD: 3 } },
  permissionDenialList: [{ tool_name: 'Bash', tool_input: { command: 'rm -r /tmp/x' } }],
};

describe('usage store', () => {
  it('stores a tick with the usage of its transcript', () => {
    const store = createStore();

    seedTranscript(store.getProjectDir(store.worktreePath));
    recordTick(store, { entry: createEntry() });

    const [record] = readRecordList(store.statsDir);

    expect(record).toMatchObject({
      kind: 'tick',
      id: 'session-1',
      role: 'team-lead',
      item: 7,
      phase: 'implement',
      costUsd: 3,
      usage: 'full',
      subagentList: [],
      deniedList: [],
      modelList: [
        expect.objectContaining({
          inputTokens: 100,
          costUsd: 3,
        }),
      ],
    });
    expect(record).not.toHaveProperty('directive');
  });

  it('falls back to the result of the tick without a transcript', () => {
    const store = createStore();

    recordTick(store, { entry: createEntry(), resultUsage: RESULT_USAGE });

    expect(readRecordList(store.statsDir)).toEqual([
      expect.objectContaining({
        usage: 'result',
        subagentList: null,
        modelList: [expect.objectContaining({ inputTokens: 5, costUsd: 3 })],
        deniedList: [{ tool: 'Bash', program: 'rm', count: 1 }],
      }),
    ]);
  });

  it('falls back to the result when the transcript has another shape', () => {
    const store = createStore();

    seedTranscript(store.getProjectDir(store.worktreePath), { rowList: [{ kind: 'new-format' }] });
    recordTick(store, { entry: createEntry(), resultUsage: RESULT_USAGE });

    expect(readRecordList(store.statsDir)).toEqual([
      expect.objectContaining({
        usage: 'result',
        subagentList: null,
        deniedList: [{ tool: 'Bash', program: 'rm', count: 1 }],
      }),
    ]);
  });

  it('keeps the denials of the result when the transcript shows none', () => {
    const store = createStore();

    seedTranscript(store.getProjectDir(store.worktreePath));
    recordTick(store, { entry: createEntry(), resultUsage: RESULT_USAGE });

    expect(readRecordList(store.statsDir)).toEqual([
      expect.objectContaining({
        usage: 'full',
        deniedList: [{ tool: 'Bash', program: 'rm', count: 1 }],
      }),
    ]);
  });

  it('says that the usage of a tick that gave no result is unknown', () => {
    const store = createStore();

    recordTick(store, { entry: createEntry({ sessionId: undefined, costUnknown: true }) });

    expect(readRecordList(store.statsDir)).toEqual([
      expect.objectContaining({ usage: 'unknown', costUnknown: true, modelList: [] }),
    ]);
  });

  it('stores nothing for a tick without a model', () => {
    const store = createStore();

    recordTick(store, { entry: createEntry({ model: null, sessionId: undefined }) });

    expect(readRecordList(store.statsDir)).toEqual([]);
  });

  it('deletes the records older than 90 days', () => {
    const store = createStore();

    recordTick(
      { ...store, now: new Date(OLD_DATE_TEXT) },
      { entry: createEntry({ at: OLD_DATE_TEXT, sessionId: 'old' }) },
    );
    recordTick(store, { entry: createEntry() });

    expect(readdirSync(store.statsDir)).toEqual(['2026-12-28_session-1.json']);
  });
});

describe('collect', () => {
  it('adds the logged ticks once', () => {
    const store = createStore();

    seedTranscript(store.getProjectDir(store.worktreePath), { rowList: createDeniedRowList() });
    appendLogEntry(store.logDir, 'team-lead-1', createEntry());
    appendLogEntry(store.logDir, 'team-lead-1', createEntry({ at: OLD_DATE_TEXT }));

    expect(collectUsage(store)).toEqual({ tickCount: 1, sessionCount: 0, deletedCount: 0 });
    expect(collectUsage(store)).toEqual({ tickCount: 0, sessionCount: 0, deletedCount: 0 });
  });

  it('adds the sessions of the repository and of no other project', () => {
    const store = createStore();
    const seed = (path, sessionId) =>
      seedTranscript(store.getProjectDir(path), { sessionId, rowList: [createCostRow()] });

    seed(store.mainRoot, 'main');
    seed(join(store.mainRoot, '.claude/worktrees/card'), 'card');
    seed(store.getWorktreePath('code-reviewer-replay-9-1'), 'replay');
    seed(store.getWorktreePath('team-lead-1'), 'tick-without-log');
    seed(`${store.mainRoot}-other`, 'other-project');
    collectUsage(store);

    expect(readRecordList(store.statsDir).map(({ id, kind }) => [id, kind])).toEqual([
      ['card', 'interactive'],
      ['main', 'interactive'],
      ['replay', 'replay'],
    ]);
  });

  it('deletes the old records and does not bring them back', () => {
    const store = createStore();

    recordTick(
      { ...store, now: new Date(OLD_DATE_TEXT) },
      { entry: createEntry({ at: OLD_DATE_TEXT, sessionId: 'old' }) },
    );
    seedTranscript(store.getProjectDir(store.mainRoot), { startedAt: OLD_DATE_TEXT });

    expect(collectUsage(store)).toEqual({ tickCount: 0, sessionCount: 0, deletedCount: 1 });
    expect(readRecordList(store.statsDir)).toEqual([]);
  });

  it('replaces the record of a session that went on', () => {
    const store = createStore();
    const projectDir = store.getProjectDir(store.mainRoot);

    seedTranscript(projectDir);
    collectUsage(store);
    seedTranscript(projectDir, { rowList: [createCostRow({ totalCostUSD: 9 })] });

    const later = new Date(Date.now() + 60_000);

    utimesSync(join(projectDir, 'session-1.jsonl'), later, later);

    expect(collectUsage(store).sessionCount).toBe(1);
    expect(readRecordList(store.statsDir).map(({ costUsd }) => costUsd)).toEqual([9]);
  });
});
