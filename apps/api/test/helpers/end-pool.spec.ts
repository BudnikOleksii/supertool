import type { Pool } from 'pg';

import { EventEmitter } from 'node:events';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { endPool, POOL_CLOSE_TIMEOUT_MS } from './end-pool.js';

const END_ERROR = new Error('pool end failed');
const DATABASE_ERROR = new Error('terminating connection due to administrator command');
const CLIENT_COUNT = 2;

const buildPool = (totalCount: number, end: () => Promise<void> = () => Promise.resolve()): Pool =>
  Object.assign(new EventEmitter(), { totalCount, end }) as unknown as Pool;

const trackEndPool = (pool: Pool) => {
  const onSettled = vi.fn();
  const promise = endPool(pool).finally(onSettled);

  return { onSettled, promise };
};

const flushPromises = (): Promise<void> =>
  new Promise((resolve) => {
    setImmediate(resolve);
  });

describe('endPool', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('stays pending until every client of the pool is closed', async () => {
    const pool = buildPool(CLIENT_COUNT);
    const { onSettled, promise } = trackEndPool(pool);

    pool.emit('remove');
    await flushPromises();
    expect(onSettled).not.toHaveBeenCalled();

    pool.emit('remove');
    await expect(promise).resolves.toBeUndefined();
    expect(pool.listenerCount('remove')).toBe(0);
  });

  it('counts a client that closes while the pool is ending', async () => {
    const pool = buildPool(1, async () => {
      pool.emit('remove');
    });

    await expect(endPool(pool)).resolves.toBeUndefined();

    expect(pool.listenerCount('remove')).toBe(0);
  });

  it('resolves without a closed client when the pool has none', async () => {
    const pool = buildPool(0);

    await expect(endPool(pool)).resolves.toBeUndefined();

    expect(pool.listenerCount('remove')).toBe(0);
  });

  it('rejects with the error of the pool and does not wait when the pool fails to end', async () => {
    vi.useFakeTimers();
    const pool = buildPool(1, () => Promise.reject(END_ERROR));

    await expect(endPool(pool)).rejects.toBe(END_ERROR);

    expect(vi.getTimerCount()).toBe(0);
    expect(pool.listenerCount('remove')).toBe(0);
  });

  it('rejects with the number of open connections when a client never closes', async () => {
    vi.useFakeTimers();
    const pool = buildPool(CLIENT_COUNT);
    const { onSettled, promise } = trackEndPool(pool);
    const expectRejection = expect(promise).rejects.toThrow('1 open connection(s)');
    pool.emit('remove');

    await vi.advanceTimersByTimeAsync(POOL_CLOSE_TIMEOUT_MS - 1);
    expect(onSettled).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    await expectRejection;
    expect(pool.listenerCount('remove')).toBe(0);
  });

  it('leaves a database error unhandled while it waits', async () => {
    const pool = buildPool(1);
    const { promise } = trackEndPool(pool);
    await flushPromises();

    expect(() => pool.emit('error', DATABASE_ERROR)).toThrow(DATABASE_ERROR);

    pool.emit('remove');
    await promise;
  });
});
