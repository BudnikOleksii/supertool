import { setImmediate as waitForTick } from 'node:timers/promises';
import { describe, expect, it } from 'vitest';

import { prepareConcurrencyLimit } from './concurrency-limit.mjs';

const LIMIT = 2;
const TASK_LIST = ['a', 'b', 'c', 'd', 'e'];

const prepareTracker = () => {
  const tracker = { running: 0, highest: 0, startedList: [] };

  const track = async (name) => {
    tracker.running += 1;
    tracker.highest = Math.max(tracker.highest, tracker.running);
    tracker.startedList.push(name);
    await waitForTick();
    tracker.running -= 1;

    return name.toUpperCase();
  };

  return { tracker, track };
};

describe('prepareConcurrencyLimit', () => {
  it('runs every task, never more than the limit at once, and keeps the order of results', async () => {
    const runLimited = prepareConcurrencyLimit(LIMIT);
    const { tracker, track } = prepareTracker();

    const actual = await Promise.all(TASK_LIST.map((name) => runLimited(() => track(name))));

    expect(actual).toEqual(['A', 'B', 'C', 'D', 'E']);
    expect(tracker.startedList).toEqual(TASK_LIST);
    expect(tracker.highest).toBe(LIMIT);
    expect(tracker.running).toBe(0);
  });

  it('passes a failure on and frees the slot of the failed task', async () => {
    const runLimited = prepareConcurrencyLimit(1);
    const failing = runLimited(() => Promise.reject(new Error('oxlint crashed')));
    const next = runLimited(() => Promise.resolve('ran'));

    await expect(failing).rejects.toThrow('oxlint crashed');
    await expect(next).resolves.toBe('ran');
  });
});
