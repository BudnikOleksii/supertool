import { Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Logger } from 'nestjs-pino';
import { EventEmitter, once } from 'node:events';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DueTransactionsScheduler } from './due-transactions.scheduler';
import { DueTransactionsService } from './due-transactions.service';

const START = new Date('2026-12-31T21:59:30Z');
const INTERVAL_MS = 60_000;
const LONG_CHECK_MS = 90_000;
const SECOND_CALL = 2;
const THIRD_CALL = 3;

const service = { createDueTransactions: vi.fn() };
const logger = { error: vi.fn() };

@Module({
  providers: [
    DueTransactionsScheduler,
    { provide: DueTransactionsService, useValue: service },
    { provide: Logger, useValue: logger },
  ],
})
class SchedulerModule {}

const createScheduler = async (): Promise<DueTransactionsScheduler> => {
  const moduleRef = await Test.createTestingModule({ imports: [SchedulerModule] }).compile();

  return moduleRef.get(DueTransactionsScheduler);
};

const getMomentList = (): string[] =>
  service.createDueTransactions.mock.calls.map(([{ now }]) => now.toISOString());

const startWithBlockedCheck = async () => {
  const gate = new EventEmitter();
  const scheduler = await createScheduler();
  service.createDueTransactions.mockReturnValueOnce(once(gate, 'end'));
  const starting = scheduler.onApplicationBootstrap();

  return { scheduler, starting, endCheck: () => gate.emit('end') };
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers({ now: START });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('DueTransactionsScheduler checks', () => {
  it('checks at the start with the current moment, then 60 seconds after each check', async () => {
    const scheduler = await createScheduler();

    await scheduler.onApplicationBootstrap();
    expect(getMomentList()).toEqual(['2026-12-31T21:59:30.000Z']);

    await vi.advanceTimersByTimeAsync(INTERVAL_MS - 1);
    expect(service.createDueTransactions).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(1);
    await vi.advanceTimersByTimeAsync(INTERVAL_MS);
    expect(getMomentList().slice(1)).toEqual([
      '2026-12-31T22:00:30.000Z',
      '2026-12-31T22:01:30.000Z',
    ]);
  });

  it('starts no check while one is running and counts the interval from its end', async () => {
    const scheduler = await createScheduler();
    await scheduler.onApplicationBootstrap();
    service.createDueTransactions.mockImplementationOnce(
      async () =>
        new Promise((resolve) => {
          setTimeout(resolve, LONG_CHECK_MS);
        }),
    );

    await vi.advanceTimersByTimeAsync(INTERVAL_MS + LONG_CHECK_MS + INTERVAL_MS - 1);
    expect(service.createDueTransactions).toHaveBeenCalledTimes(SECOND_CALL);

    await vi.advanceTimersByTimeAsync(1);
    expect(service.createDueTransactions).toHaveBeenCalledTimes(THIRD_CALL);
  });

  it('logs a check that throws and goes on', async () => {
    const scheduler = await createScheduler();
    const error = new Error('unexpected');
    service.createDueTransactions.mockRejectedValueOnce(error);

    await expect(scheduler.onApplicationBootstrap()).resolves.toBeUndefined();
    expect(logger.error.mock.calls).toEqual([[{ err: error }, expect.any(String)]]);
    expect(logger.error.mock.calls[0]?.[0].err).toBe(error);

    await vi.advanceTimersByTimeAsync(INTERVAL_MS);
    expect(service.createDueTransactions).toHaveBeenCalledTimes(SECOND_CALL);
  });
});

describe('DueTransactionsScheduler stop', () => {
  it('leaves no timer between two checks, also when it is called twice', async () => {
    const scheduler = await createScheduler();
    await scheduler.onApplicationBootstrap();
    expect(vi.getTimerCount()).toBe(1);

    await scheduler.beforeApplicationShutdown();
    await scheduler.beforeApplicationShutdown();

    expect(vi.getTimerCount()).toBe(0);
  });

  it('waits for the running check, tells it to stop and leaves no timer', async () => {
    const { scheduler, starting, endCheck } = await startWithBlockedCheck();
    const isStopped = vi.fn();

    const stopping = scheduler.beforeApplicationShutdown().then(isStopped);
    await vi.advanceTimersByTimeAsync(INTERVAL_MS);
    expect(isStopped).not.toHaveBeenCalled();
    expect(service.createDueTransactions.mock.calls[0]?.[0].signal.aborted).toBe(true);

    endCheck();
    await Promise.all([starting, stopping]);

    expect(vi.getTimerCount()).toBe(0);
    expect(service.createDueTransactions).toHaveBeenCalledTimes(1);
  });

  it('starts no check when the stop came before the start', async () => {
    const scheduler = await createScheduler();

    await scheduler.beforeApplicationShutdown();
    await scheduler.onApplicationBootstrap();

    expect(service.createDueTransactions).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('runs no check in an application that is created and closed without init()', async () => {
    const moduleRef = await Test.createTestingModule({ imports: [SchedulerModule] }).compile();
    const app = moduleRef.createNestApplication();

    await app.close();

    expect(service.createDueTransactions).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });
});
