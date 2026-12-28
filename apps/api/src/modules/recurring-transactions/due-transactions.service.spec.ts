import type { Logger as PinoLogger } from 'nestjs-pino';

import { Test } from '@nestjs/testing';
import { DrizzleQueryError } from 'drizzle-orm';
import { Logger } from 'nestjs-pino';
import { DatabaseError } from 'pg';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RECURRING_TRANSACTION_STATUS } from '@supertool/config/src/api-limits/recurring-transaction';

import type { LockedRule } from './recurring-transactions.repository';

import { ENV } from '../../app/env.schema';
import { AnalyticsCacheService } from '../analytics/analytics-cache.service';
import { DueTransactionsService } from './due-transactions.service';
import { RecurringTransactionDatesService } from './recurring-transaction-dates.service';
import { RecurringTransactionsRepository } from './recurring-transactions.repository';

const AMOUNT = '987.65';
const NOTE = 'secret note';
const NOW = new Date('2027-01-05T10:00:00Z');
const TODAY = '2027-01-05';
const REFUSAL_CODE = '23514';
const REFUSAL_LENGTH = 100;
const RULE_COUNT = 3;
const LAST_INDEX = -1;

const buildRule = (change: Partial<LockedRule> = {}): LockedRule => ({
  id: 'rule-1',
  userId: 'user-1',
  categoryId: 'category-1',
  type: 'expense',
  amount: AMOUNT,
  currency: 'UAH',
  note: NOTE,
  startDate: TODAY,
  interval: 'month',
  step: 1,
  endDate: null,
  lastCreatedDate: null,
  createdAt: new Date('2026-12-28T10:00:00Z'),
  isPaused: false,
  status: RECURRING_TRANSACTION_STATUS.active,
  ...change,
});

const buildRefusal = (): DrizzleQueryError =>
  new DrizzleQueryError(
    'insert into "transactions"',
    [AMOUNT, NOTE],
    Object.assign(new DatabaseError('refused by a check', REFUSAL_LENGTH, 'error'), {
      code: REFUSAL_CODE,
      constraint: 'transactions_amount_positive',
      detail: `Failing row contains (${AMOUNT}, ${NOTE}).`,
    }),
  );

const repository = {
  findScheduleList: vi.fn(),
  runInTransaction: vi.fn(),
  findOneForUpdate: vi.fn(),
  insertTransactions: vi.fn(),
  updateLastCreatedDate: vi.fn(),
};
const analyticsCache = { invalidateUser: vi.fn() };
const logger = { error: vi.fn<PinoLogger['error']>() };

const createService = async (): Promise<DueTransactionsService> => {
  const moduleRef = await Test.createTestingModule({
    providers: [
      DueTransactionsService,
      RecurringTransactionDatesService,
      { provide: RecurringTransactionsRepository, useValue: repository },
      { provide: AnalyticsCacheService, useValue: analyticsCache },
      { provide: Logger, useValue: logger },
      { provide: ENV, useValue: { APP_TIME_ZONE: 'Europe/Kyiv' } },
    ],
  }).compile();

  return moduleRef.get(DueTransactionsService);
};

const storeRules = (ruleList: LockedRule[]): void => {
  repository.findScheduleList.mockResolvedValue(ruleList);
  repository.findOneForUpdate.mockImplementation(async (id: string) =>
    ruleList.find((rule) => rule.id === id),
  );
};

const storeThreeRules = (): void => {
  storeRules(
    Array.from({ length: RULE_COUNT }, (_value, index) =>
      buildRule({ id: `rule-${index + 1}`, userId: `user-${index + 1}` }),
    ),
  );
};

const refuseRule = (id: string, error: Error): void => {
  repository.insertTransactions.mockImplementation(async (rule: LockedRule) => {
    if (rule.id === id) {
      throw error;
    }
  });
};

const getUpdateList = (): unknown[][] => repository.updateLastCreatedDate.mock.calls;

const runCheck = async (
  service: DueTransactionsService,
  signal = new AbortController().signal,
): Promise<void> => service.createDueTransactions({ now: NOW, signal });

beforeEach(() => {
  vi.resetAllMocks();
  repository.runInTransaction.mockImplementation(
    async (callback: (bound: typeof repository) => Promise<unknown>) => callback(repository),
  );
});

describe('DueTransactionsService failures', () => {
  it('does the other rules and tries the failed one again at the next check', async () => {
    const service = await createService();
    storeThreeRules();
    refuseRule('rule-2', buildRefusal());

    await runCheck(service);

    expect(getUpdateList()).toEqual([
      ['rule-1', TODAY],
      ['rule-3', TODAY],
    ]);

    repository.insertTransactions.mockReset();
    storeRules([buildRule({ id: 'rule-2' })]);
    await runCheck(service);

    expect(getUpdateList().at(LAST_INDEX)).toEqual(['rule-2', TODAY]);
  });

  it('logs the failed rule once with its id and without its amount and note', async () => {
    const service = await createService();
    storeThreeRules();
    refuseRule('rule-2', buildRefusal());

    await runCheck(service);

    expect(logger.error.mock.calls).toEqual([
      [
        {
          ruleId: 'rule-2',
          err: {
            name: 'error',
            message: 'refused by a check',
            code: REFUSAL_CODE,
            constraint: 'transactions_amount_positive',
          },
        },
        expect.any(String),
      ],
    ]);
    expect(JSON.stringify(logger.error.mock.calls)).not.toContain(AMOUNT);
    expect(JSON.stringify(logger.error.mock.calls)).not.toContain(NOTE);
  });

  it('logs only the name of an error with parameters and without a cause', async () => {
    const service = await createService();
    storeRules([buildRule()]);
    refuseRule('rule-1', new DrizzleQueryError('insert', [AMOUNT, NOTE]));

    await runCheck(service);

    expect(logger.error.mock.calls).toEqual([
      [{ ruleId: 'rule-1', err: { name: 'Error' } }, expect.any(String)],
    ]);
  });

  it('logs a failed read of the rules without a rule id, and the next check works', async () => {
    const service = await createService();
    storeRules([buildRule()]);
    repository.findScheduleList.mockRejectedValueOnce(new Error('no connection'));

    await runCheck(service);

    expect(logger.error.mock.calls).toEqual([
      [{ err: { name: 'Error', message: 'no connection' } }, expect.any(String)],
    ]);
    expect(repository.runInTransaction).not.toHaveBeenCalled();

    await runCheck(service);

    expect(getUpdateList()).toEqual([['rule-1', TODAY]]);
  });
});

describe('DueTransactionsService stop', () => {
  it('finishes the current rule after the stop signal and starts no other', async () => {
    const service = await createService();
    const abortController = new AbortController();
    storeThreeRules();
    repository.insertTransactions.mockImplementation(async () => {
      abortController.abort();
    });

    await runCheck(service, abortController.signal);

    expect(getUpdateList()).toEqual([['rule-1', TODAY]]);
  });
});
