import { Test } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  CreateRecurringTransactionInput,
  LockedRule,
  StoredRecurringTransaction,
} from './recurring-transactions.repository';

import { ENV } from '../../app/env.schema';
import { AnalyticsCacheService } from '../analytics/analytics-cache.service';
import { RecurringTransactionDatesService } from './recurring-transaction-dates.service';
import { RecurringTransactionsRepository } from './recurring-transactions.repository';

const KYIV = 'Europe/Kyiv';
const NEW_YORK = 'America/New_York';
const USER_ID = 'user-1';
const RULE_ID = 'rule-1';
const NOW = new Date('2027-01-05T10:00:00Z');
const TODAY = '2027-01-05';
const TOMORROW = '2027-01-06';

const buildRule = (change: Partial<LockedRule> = {}): LockedRule => ({
  id: RULE_ID,
  userId: USER_ID,
  categoryId: 'category-1',
  type: 'expense',
  amount: '987.65',
  currency: 'UAH',
  note: '',
  startDate: '2027-01-01',
  interval: 'day',
  step: 1,
  endDate: null,
  lastCreatedDate: '2027-01-04',
  createdAt: new Date('2026-12-28T10:00:00Z'),
  ...change,
});

const buildInput = (startDate: string): CreateRecurringTransactionInput => ({
  userId: USER_ID,
  categoryId: 'category-1',
  type: 'expense',
  amount: '987.65',
  currency: 'UAH',
  note: '',
  startDate,
  interval: 'month',
  step: 1,
  endDate: null,
  createdAt: NOW,
});

const buildStoredRule = (input: CreateRecurringTransactionInput): StoredRecurringTransaction => {
  const { userId: _userId, ...rule } = input;

  return {
    ...rule,
    id: RULE_ID,
    categoryName: 'Rent',
    categoryParentName: null,
    lastCreatedDate: null,
    createdAt: NOW.toISOString(),
    updatedAt: NOW.toISOString(),
  };
};

const repository = {
  findScheduleList: vi.fn(),
  runInTransaction: vi.fn(),
  create: vi.fn(),
  findOneForUpdate: vi.fn(),
  insertTransactions: vi.fn(),
  updateLastCreatedDate: vi.fn(),
};
const analyticsCache = { invalidateUser: vi.fn() };

const createService = async (timeZone = KYIV): Promise<RecurringTransactionDatesService> => {
  const moduleRef = await Test.createTestingModule({
    providers: [
      RecurringTransactionDatesService,
      { provide: RecurringTransactionsRepository, useValue: repository },
      { provide: AnalyticsCacheService, useValue: analyticsCache },
      { provide: ENV, useValue: { APP_TIME_ZONE: timeZone } },
    ],
  }).compile();

  return moduleRef.get(RecurringTransactionDatesService);
};

const storeOnCreate = (input: CreateRecurringTransactionInput): StoredRecurringTransaction => {
  const storedRule = buildStoredRule(input);
  repository.create.mockResolvedValue(storedRule);
  repository.findOneForUpdate.mockResolvedValue(
    buildRule({ ...input, id: RULE_ID, lastCreatedDate: null }),
  );

  return storedRule;
};

const recordEvents = (): string[] => {
  const eventList: string[] = [];
  repository.runInTransaction.mockImplementation(
    async (callback: (bound: typeof repository) => Promise<unknown>) =>
      callback(repository).finally(() => eventList.push('end of the database transaction')),
  );
  analyticsCache.invalidateUser.mockImplementation((userId: string) => eventList.push(userId));

  return eventList;
};

beforeEach(() => {
  vi.resetAllMocks();
  repository.runInTransaction.mockImplementation(
    async (callback: (bound: typeof repository) => Promise<unknown>) => callback(repository),
  );
});

describe('RecurringTransactionDatesService.findNextDate', () => {
  it.each([
    ['today when nothing is created yet', { lastCreatedDate: null }, TODAY],
    ['today when an earlier date is the last created one', {}, TODAY],
    ['the day after the created one', { lastCreatedDate: TODAY }, TOMORROW],
    ['nothing after the end date', { lastCreatedDate: TODAY, endDate: TODAY }, null],
  ])('gives %s', async (_name, change, expectedDate) => {
    const service = await createService();

    expect(service.findNextDate(buildRule(change), NOW)).toBe(expectedDate);
  });

  it.each([
    [KYIV, '2027-01-01'],
    [NEW_YORK, '2026-12-31'],
  ])('takes today from the time zone %s', async (timeZone, expectedDate) => {
    const service = await createService(timeZone);
    const rule = buildRule({ startDate: '2026-01-01', lastCreatedDate: null });

    expect(service.findNextDate(rule, new Date('2026-12-31T22:30:00Z'))).toBe(expectedDate);
  });
});

describe('RecurringTransactionDatesService.findDueRuleList', () => {
  it('gives only the rules that have a date to create', async () => {
    const service = await createService();
    const dueRule = buildRule();
    repository.findScheduleList.mockResolvedValue([
      buildRule({ id: 'done', lastCreatedDate: TODAY }),
      dueRule,
      buildRule({ id: 'later', startDate: TOMORROW, lastCreatedDate: null }),
    ]);

    expect(await service.findDueRuleList(NOW)).toEqual([dueRule]);
  });

  it.each([
    ['2026-12-31T21:59:59Z', 0],
    ['2026-12-31T22:00:00Z', 1],
  ])('has a day due from its first moment in the time zone: %s', async (moment, ruleCount) => {
    const service = await createService();
    repository.findScheduleList.mockResolvedValue([buildRule({ lastCreatedDate: null })]);

    expect(await service.findDueRuleList(new Date(moment))).toHaveLength(ruleCount);
  });
});

describe('RecurringTransactionDatesService.createDueTransactions', () => {
  it.each([
    [KYIV, ['2027-01-04', TODAY]],
    [NEW_YORK, ['2027-01-03', '2027-01-04', TODAY]],
  ])('counts from the day on which the rule was stored in %s', async (timeZone, dateList) => {
    const service = await createService(timeZone);
    const rule = buildRule({
      startDate: '2020-01-01',
      lastCreatedDate: null,
      createdAt: new Date('2027-01-03T22:30:00Z'),
    });
    repository.findOneForUpdate.mockResolvedValue(rule);

    await service.createDueTransactions(rule, NOW);

    expect(repository.insertTransactions.mock.calls).toEqual([[rule, dateList]]);
  });

  it('takes the dates and the values from the rule that was read with the lock', async () => {
    const service = await createService();
    const lockedRule = buildRule({ amount: '1.00', lastCreatedDate: '2027-01-03' });
    repository.findOneForUpdate.mockResolvedValue(lockedRule);

    await service.createDueTransactions(buildRule({ lastCreatedDate: null }), NOW);

    expect(repository.findOneForUpdate).toHaveBeenCalledWith(RULE_ID);
    expect(repository.insertTransactions.mock.calls).toEqual([[lockedRule, ['2027-01-04', TODAY]]]);
    expect(repository.updateLastCreatedDate.mock.calls).toEqual([[RULE_ID, TODAY]]);
  });

  it.each([
    ['is gone', null],
    ['was done by another process', buildRule({ lastCreatedDate: TODAY })],
  ])('creates nothing when the rule %s', async (_name, lockedRule) => {
    const service = await createService();
    repository.findOneForUpdate.mockResolvedValue(lockedRule);

    await service.createDueTransactions(buildRule(), NOW);

    expect(repository.insertTransactions).not.toHaveBeenCalled();
    expect(repository.updateLastCreatedDate).not.toHaveBeenCalled();
    expect(analyticsCache.invalidateUser).toHaveBeenCalledWith(USER_ID);
  });

  it('drops the numbers of the user after the database transaction', async () => {
    const service = await createService();
    const eventList = recordEvents();
    repository.findOneForUpdate.mockResolvedValue(buildRule());

    await service.createDueTransactions(buildRule(), NOW);

    expect(eventList).toEqual(['end of the database transaction', USER_ID]);
  });

  it('passes a failure on and drops the numbers of the user all the same', async () => {
    const service = await createService();
    const eventList = recordEvents();
    const refusal = new Error('refused');
    repository.findOneForUpdate.mockResolvedValue(buildRule());
    repository.insertTransactions.mockRejectedValue(refusal);

    await expect(service.createDueTransactions(buildRule(), NOW)).rejects.toBe(refusal);

    expect(repository.updateLastCreatedDate).not.toHaveBeenCalled();
    expect(eventList).toEqual(['end of the database transaction', USER_ID]);
  });
});

describe('RecurringTransactionDatesService.createRule', () => {
  it('creates the transaction of today, then drops the numbers of the user', async () => {
    const service = await createService();
    const eventList = recordEvents();
    const input = buildInput(TODAY);
    const storedRule = storeOnCreate(input);

    expect(await service.createRule(input)).toEqual({ ...storedRule, lastCreatedDate: TODAY });
    expect(repository.create.mock.calls).toEqual([[input]]);
    expect(repository.insertTransactions.mock.calls).toEqual([[expect.any(Object), [TODAY]]]);
    expect(eventList).toEqual(['end of the database transaction', USER_ID]);
  });

  it('keeps the numbers of the user when no date is due', async () => {
    const service = await createService();
    const input = buildInput(TOMORROW);
    const storedRule = storeOnCreate(input);

    expect(await service.createRule(input)).toEqual(storedRule);
    expect(repository.insertTransactions).not.toHaveBeenCalled();
    expect(analyticsCache.invalidateUser).not.toHaveBeenCalled();
  });
});
