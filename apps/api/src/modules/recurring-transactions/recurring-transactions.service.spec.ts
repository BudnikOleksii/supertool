import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  RECURRING_TRANSACTION_REFUSAL_REASON,
  RECURRING_TRANSACTION_STATUS,
} from '@supertool/config/src/api-limits/recurring-transaction';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

import type { CreateRecurringTransactionDto } from './dtos/create-recurring-transaction.dto';
import type { LockedRule, StoredRecurringTransaction } from './recurring-transactions.repository';

import { ENV } from '../../app/env.schema';
import { AnalyticsCacheService } from '../analytics/analytics-cache.service';
import { TransactionCategoriesService } from '../transaction-categories/transaction-categories.service';
import { RecurringTransactionDatesService } from './recurring-transaction-dates.service';
import { RecurringTransactionsRepository } from './recurring-transactions.repository';
import { RecurringTransactionsService } from './recurring-transactions.service';

const USER_ID = 'user-id';
const KYIV = 'Europe/Kyiv';
const PAGE_LIMIT = 3;
const LAST_PAGE = 2;
const PAGE_AFTER_LAST = 3;

const buildRule = (
  change: Partial<StoredRecurringTransaction> = {},
): StoredRecurringTransaction => ({
  id: 'rule-1',
  type: 'expense',
  amount: '15000.00',
  currency: 'UAH',
  note: '',
  categoryId: 'category-id',
  categoryName: 'Rent',
  categoryParentName: 'Housing',
  startDate: '2026-01-05',
  interval: 'month',
  step: 1,
  endDate: null,
  lastCreatedDate: null,
  isPaused: false,
  status: RECURRING_TRANSACTION_STATUS.active,
  createdAt: '2026-01-05T00:00:00.000Z',
  updatedAt: '2026-01-05T00:00:00.000Z',
  ...change,
});

const buildAnswer = (
  change: Partial<StoredRecurringTransaction> = {},
): Omit<StoredRecurringTransaction, 'lastCreatedDate' | 'isPaused'> => {
  const { lastCreatedDate: _lastCreatedDate, isPaused: _isPaused, ...answer } = buildRule(change);

  return answer;
};

const buildDto = (
  change: Partial<CreateRecurringTransactionDto> = {},
): CreateRecurringTransactionDto => ({
  type: 'expense',
  amount: '15000',
  currency: 'UAH',
  categoryId: 'category-id',
  startDate: '2026-01-05',
  interval: 'month',
  step: 1,
  ...change,
});

const repository = {
  findAllByUserId: vi.fn(),
  findOneByUserIdAndId: vi.fn(),
  runInTransaction: vi.fn(),
  create: vi.fn(),
  findOneForUpdate: vi.fn(),
  insertTransactions: vi.fn(),
  updateLastCreatedDate: vi.fn(),
  findManyForUpdate: vi.fn(),
  update: vi.fn(),
  pause: vi.fn(),
  resume: vi.fn(),
  deleteMany: vi.fn(),
};
const analyticsCache = { invalidateUser: vi.fn() };
const categoriesService = { findOne: vi.fn() };

const createService = async (timeZone = KYIV): Promise<RecurringTransactionsService> => {
  const moduleRef = await Test.createTestingModule({
    providers: [
      RecurringTransactionsService,
      RecurringTransactionDatesService,
      { provide: RecurringTransactionsRepository, useValue: repository },
      { provide: TransactionCategoriesService, useValue: categoriesService },
      { provide: AnalyticsCacheService, useValue: analyticsCache },
      { provide: ENV, useValue: { APP_TIME_ZONE: timeZone } },
    ],
  }).compile();

  return moduleRef.get(RecurringTransactionsService);
};

const setNow = (moment: string): void => {
  vi.useFakeTimers({ now: new Date(moment), toFake: ['Date'] });
};

const buildLockedRule = (change: Partial<StoredRecurringTransaction> = {}): LockedRule => {
  const { categoryName: _name, categoryParentName: _parentName, ...rule } = buildRule(change);

  return { ...rule, userId: USER_ID, createdAt: new Date() };
};

const storeOnCreate = (change: Partial<StoredRecurringTransaction> = {}): LockedRule => {
  const lockedRule = buildLockedRule(change);
  categoriesService.findOne.mockResolvedValue({ type: 'expense' });
  repository.create.mockResolvedValue('rule-1');
  repository.findOneForUpdate.mockResolvedValue(lockedRule);
  repository.findOneByUserIdAndId.mockImplementation(async () =>
    buildRule({
      ...change,
      lastCreatedDate: repository.updateLastCreatedDate.mock.lastCall?.[1] ?? null,
    }),
  );

  return lockedRule;
};

const storeOnUpdate = (change: Partial<StoredRecurringTransaction> = {}): void => {
  categoriesService.findOne.mockResolvedValue({ type: 'expense' });
  repository.findOneByUserIdAndId.mockResolvedValue(
    buildRule({ ...change, lastCreatedDate: '2027-03-05' }),
  );
  repository.findManyForUpdate.mockResolvedValue([
    buildLockedRule({ lastCreatedDate: '2027-03-05' }),
  ]);
};

beforeEach(() => {
  vi.resetAllMocks();
  repository.runInTransaction.mockImplementation(
    async (callback: (bound: typeof repository) => Promise<unknown>) => callback(repository),
  );
  setNow('2027-03-05T10:00:00Z');
});

afterEach(() => {
  vi.useRealTimers();
});

describe('RecurringTransactionsService reads', () => {
  it('gives today as the next date, and the following date one day later', async () => {
    const service = await createService();
    repository.findOneByUserIdAndId.mockResolvedValue(buildRule());

    expect(await service.findOne(USER_ID, 'rule-1')).toEqual({
      ...buildAnswer(),
      nextDate: '2027-03-05',
    });

    setNow('2027-03-06T10:00:00Z');

    expect(await service.findOne(USER_ID, 'rule-1')).toMatchObject({ nextDate: '2027-04-05' });
    expect(repository.findOneByUserIdAndId).toHaveBeenCalledWith(USER_ID, 'rule-1', '2027-03-06');
  });

  it.each([
    { lastCreatedDate: '2027-03-05', endDate: null, nextDate: '2027-04-05' },
    { lastCreatedDate: '2027-03-05', endDate: '2027-03-05', nextDate: null },
    { lastCreatedDate: '2027-02-05', endDate: null, nextDate: '2027-03-05' },
  ])('answers with the date after the created one: %o', async (dateCase) => {
    const { lastCreatedDate, endDate, nextDate } = dateCase;
    const service = await createService();
    const rule = buildRule({ lastCreatedDate, endDate });
    repository.findOneByUserIdAndId.mockResolvedValue(rule);
    repository.findAllByUserId.mockResolvedValue([rule]);
    const answer = { ...buildAnswer({ endDate }), nextDate };

    expect(await service.findOne(USER_ID, rule.id)).toEqual(answer);
    expect(await service.findAll(USER_ID, {})).toEqual({
      data: [answer],
      meta: expect.any(Object),
    });
  });

  it.each([
    [KYIV, '2027-01-01'],
    ['America/New_York', '2026-12-31'],
  ])('takes today from the time zone %s', async (timeZone, expectedDate) => {
    setNow('2026-12-31T22:30:00Z');
    const service = await createService(timeZone);
    const rule = buildRule({ startDate: '2026-01-01', interval: 'day' });
    repository.findOneByUserIdAndId.mockResolvedValue(rule);
    repository.findAllByUserId.mockResolvedValue([rule]);

    expect(await service.findOne(USER_ID, rule.id)).toMatchObject({ nextDate: expectedDate });
    expect(await service.findAll(USER_ID, {})).toMatchObject({
      data: [{ nextDate: expectedDate }],
    });
  });

  it('answers with the status of the repository, and without a next date for a paused rule', async () => {
    const service = await createService();
    const rule = buildRule({ isPaused: true, status: RECURRING_TRANSACTION_STATUS.paused });
    repository.findOneByUserIdAndId.mockResolvedValue(rule);

    expect(await service.findOne(USER_ID, rule.id)).toEqual({
      ...buildAnswer({ status: RECURRING_TRANSACTION_STATUS.paused }),
      nextDate: null,
    });
  });

  it('asks the repository for the status and counts the rules that it gives', async () => {
    const service = await createService();
    const { active } = RECURRING_TRANSACTION_STATUS;
    repository.findAllByUserId.mockResolvedValue([buildRule({ id: 'a' }), buildRule({ id: 'b' })]);

    expect(await service.findAll(USER_ID, { status: active, limit: 1 })).toMatchObject({
      data: [{ id: 'a' }],
      meta: { total: 2 },
    });
    expect(repository.findAllByUserId.mock.calls).toEqual([
      [{ userId: USER_ID, today: '2027-03-05', status: active }],
    ]);
  });

  it('answers 404 for a rule that the user does not have', async () => {
    const service = await createService();
    repository.findOneByUserIdAndId.mockResolvedValue(null);

    await expect(service.findOne(USER_ID, 'unknown')).rejects.toMatchObject({
      response: { code: ErrorCode.NotFound },
    });
  });

  it('orders by the next date, then by the id, with the ended rules last, and cuts the pages', async () => {
    const service = await createService();
    repository.findAllByUserId.mockResolvedValue([
      buildRule({ id: 'e', endDate: '2026-12-05' }),
      buildRule({ id: 'c', startDate: '2026-01-10' }),
      buildRule({ id: 'd', endDate: '2026-12-05' }),
      buildRule({ id: 'b', startDate: '2026-01-10' }),
      buildRule({ id: 'a', startDate: '2028-01-01' }),
      buildRule({ id: 'f', startDate: '2020-01-06' }),
    ]);

    const firstPage = await service.findAll(USER_ID, { page: 1, limit: PAGE_LIMIT });
    const lastPage = await service.findAll(USER_ID, { page: LAST_PAGE, limit: PAGE_LIMIT });
    const pageAfterLast = await service.findAll(USER_ID, {
      page: PAGE_AFTER_LAST,
      limit: PAGE_LIMIT,
    });

    expect(firstPage.data.map(({ id }) => id)).toEqual(['f', 'b', 'c']);
    expect(lastPage.data.map(({ id }) => id)).toEqual(['a', 'd', 'e']);
    expect(lastPage.data.map(({ nextDate }) => nextDate)).toEqual(['2028-01-01', null, null]);
    expect(firstPage.meta).toEqual({ page: 1, limit: PAGE_LIMIT, total: 6 });
    expect(pageAfterLast).toEqual({
      data: [],
      meta: { page: PAGE_AFTER_LAST, limit: PAGE_LIMIT, total: 6 },
    });
  });
});

describe('RecurringTransactionsService.create', () => {
  it('stores the rule with the default values and creates the transaction of today', async () => {
    const service = await createService();
    const lockedRule = storeOnCreate();

    expect(await service.create(USER_ID, buildDto())).toEqual({
      ...buildAnswer(),
      nextDate: '2027-04-05',
    });
    expect(categoriesService.findOne).toHaveBeenCalledWith(USER_ID, 'category-id');
    expect(repository.create).toHaveBeenCalledWith({
      ...buildDto(),
      userId: USER_ID,
      note: '',
      endDate: null,
      createdAt: new Date('2027-03-05T10:00:00Z'),
    });
    expect(repository.insertTransactions.mock.calls).toEqual([[lockedRule, ['2027-03-05']]]);
    expect(repository.updateLastCreatedDate.mock.calls).toEqual([['rule-1', '2027-03-05']]);
    expect(analyticsCache.invalidateUser.mock.calls).toEqual([[USER_ID]]);
  });

  it('answers without a next date when today is the end date', async () => {
    const service = await createService();
    storeOnCreate({ endDate: '2027-03-05' });

    expect(await service.create(USER_ID, buildDto({ endDate: '2027-03-05' }))).toMatchObject({
      nextDate: null,
    });
    expect(repository.insertTransactions).toHaveBeenCalledTimes(1);
  });

  it('creates nothing for a rule from years ago whose next date is later', async () => {
    const service = await createService();
    storeOnCreate({ startDate: '2020-01-06' });

    expect(await service.create(USER_ID, buildDto({ startDate: '2020-01-06' }))).toMatchObject({
      nextDate: '2027-03-06',
    });
    expect(repository.insertTransactions).not.toHaveBeenCalled();
    expect(repository.updateLastCreatedDate).not.toHaveBeenCalled();
    expect(analyticsCache.invalidateUser).not.toHaveBeenCalled();
  });

  it('decides the day of today once, before midnight', async () => {
    const service = await createService();
    setNow('2027-03-05T21:59:59Z');
    storeOnCreate();
    categoriesService.findOne.mockImplementation(async () => {
      setNow('2027-03-05T22:00:01Z');

      return { type: 'expense' };
    });

    expect(await service.create(USER_ID, buildDto())).toMatchObject({ nextDate: '2027-04-05' });
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({ createdAt: new Date('2027-03-05T21:59:59Z') }),
    );
    expect(repository.insertTransactions).toHaveBeenCalledTimes(1);
  });

  it('answers 404 first when the category is unknown and no date is left', async () => {
    const service = await createService();
    categoriesService.findOne.mockRejectedValue(
      new NotFoundException({ code: ErrorCode.NotFound, message: 'Category not found' }),
    );

    await expect(
      service.create(USER_ID, buildDto({ endDate: '2026-12-05' })),
    ).rejects.toMatchObject({ response: { code: ErrorCode.NotFound } });
    expect(repository.create).not.toHaveBeenCalled();
  });

  it.each([
    [
      'the type is wrong and no date is left',
      'income',
      RECURRING_TRANSACTION_REFUSAL_REASON.categoryTypeMismatch,
    ],
    ['only no date is left', 'expense', RECURRING_TRANSACTION_REFUSAL_REASON.noDateLeft],
  ])('refuses the rule when %s', async (_name, categoryType, reason) => {
    const service = await createService();
    categoriesService.findOne.mockResolvedValue({ type: categoryType });

    await expect(
      service.create(USER_ID, buildDto({ endDate: '2026-12-05' })),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.UnprocessableEntity, details: { reason } },
    });
    expect(repository.create).not.toHaveBeenCalled();
  });
});

describe('RecurringTransactionsService.update', () => {
  it('stores the values with the default ones and answers with the next date', async () => {
    const service = await createService();
    storeOnUpdate({ startDate: '2026-01-10' });

    expect(await service.update(USER_ID, 'rule-1', buildDto({ startDate: '2026-01-10' }))).toEqual({
      ...buildAnswer({ startDate: '2026-01-10' }),
      nextDate: '2027-03-10',
    });
    expect(repository.findOneByUserIdAndId).toHaveBeenCalledWith(USER_ID, 'rule-1', '2027-03-05');
    expect(repository.update).toHaveBeenCalledWith({
      id: 'rule-1',
      userId: USER_ID,
      values: { ...buildDto({ startDate: '2026-01-10' }), note: '', endDate: null },
      lastCreatedDate: '2027-03-05',
      updatedAt: new Date('2027-03-05T10:00:00Z'),
    });
  });

  it('accepts a change that leaves no date', async () => {
    const service = await createService();
    storeOnUpdate({ endDate: '2026-12-05' });

    expect(
      await service.update(USER_ID, 'rule-1', buildDto({ endDate: '2026-12-05' })),
    ).toMatchObject({ nextDate: null });
  });

  it.each([
    ['is unknown', async () => Promise.reject(new Error('the category was read'))],
    ['has the other type', async () => ({ type: 'income' })],
  ])('answers 404 for an unknown rule first when the category %s', async (_name, findCategory) => {
    const service = await createService();
    repository.findOneByUserIdAndId.mockResolvedValue(null);
    categoriesService.findOne.mockImplementation(findCategory);

    await expect(service.update(USER_ID, 'unknown', buildDto())).rejects.toMatchObject({
      response: { code: ErrorCode.NotFound, message: 'Recurring transaction not found' },
    });
    expect(repository.runInTransaction).not.toHaveBeenCalled();
  });

  it('answers 404 for an unknown category', async () => {
    const service = await createService();
    repository.findOneByUserIdAndId.mockResolvedValue(buildRule());
    categoriesService.findOne.mockRejectedValue(
      new NotFoundException({ code: ErrorCode.NotFound, message: 'Category not found' }),
    );

    await expect(service.update(USER_ID, 'rule-1', buildDto())).rejects.toMatchObject({
      response: { code: ErrorCode.NotFound, message: 'Category not found' },
    });
    expect(repository.runInTransaction).not.toHaveBeenCalled();
  });

  it.each([undefined, '2026-12-05'])(
    'refuses a category of the other type with the end date %s',
    async (endDate) => {
      const service = await createService();
      repository.findOneByUserIdAndId.mockResolvedValue(buildRule());
      categoriesService.findOne.mockResolvedValue({ type: 'income' });

      await expect(
        service.update(USER_ID, 'rule-1', { ...buildDto(), ...(endDate ? { endDate } : {}) }),
      ).rejects.toMatchObject({
        response: {
          code: ErrorCode.UnprocessableEntity,
          details: { reason: RECURRING_TRANSACTION_REFUSAL_REASON.categoryTypeMismatch },
        },
      });
      expect(repository.runInTransaction).not.toHaveBeenCalled();
    },
  );

  it('answers 404 when the rule is deleted after the checks', async () => {
    const service = await createService();
    storeOnUpdate();
    repository.findManyForUpdate.mockResolvedValue([]);

    await expect(service.update(USER_ID, 'rule-1', buildDto())).rejects.toMatchObject({
      response: { code: ErrorCode.NotFound },
    });
  });
});

describe('RecurringTransactionsService deletes', () => {
  it('deletes one rule', async () => {
    const service = await createService();
    repository.findManyForUpdate.mockResolvedValue([
      buildLockedRule({ lastCreatedDate: '2027-03-05' }),
    ]);

    await service.delete(USER_ID, 'rule-1');

    expect(repository.findManyForUpdate).toHaveBeenCalledWith(USER_ID, ['rule-1'], '2027-03-05');
    expect(repository.deleteMany.mock.calls).toEqual([[USER_ID, ['rule-1']]]);
  });

  it('answers 404 when the rule is not found', async () => {
    const service = await createService();
    repository.findManyForUpdate.mockResolvedValue([]);

    await expect(service.delete(USER_ID, 'unknown')).rejects.toMatchObject({
      response: { code: ErrorCode.NotFound },
    });
  });

  it('lists the ids that were not found in the order of the request', async () => {
    const service = await createService();
    repository.findManyForUpdate.mockResolvedValue([buildLockedRule()]);

    expect(await service.bulkDelete(USER_ID, ['z', 'rule-1', 'a'])).toEqual({
      deletedCount: 1,
      failedList: [
        { id: 'z', reason: ErrorCode.NotFound },
        { id: 'a', reason: ErrorCode.NotFound },
      ],
    });
  });
});

describe('RecurringTransactionsService pause and resume', () => {
  const { active, paused, finished } = RECURRING_TRANSACTION_STATUS;

  it.each([
    {
      action: 'pause',
      locked: { status: active },
      stored: { isPaused: true, status: paused },
      nextDate: null,
    },
    {
      action: 'resume',
      locked: { isPaused: true, status: paused },
      stored: { isPaused: false, status: active },
      nextDate: '2027-04-05',
    },
  ] as const)('answers a $action with the changed rule', async (ruleCase) => {
    const { action, locked, stored, nextDate } = ruleCase;
    const service = await createService();
    storeOnUpdate(stored);
    repository.findManyForUpdate.mockResolvedValue([
      buildLockedRule({ ...locked, lastCreatedDate: '2027-03-05' }),
    ]);

    expect(await service[action](USER_ID, 'rule-1')).toEqual({
      ...buildAnswer({ status: stored.status }),
      nextDate,
    });
    expect(repository[action]).toHaveBeenCalledOnce();
  });

  it.each(['pause', 'resume'] as const)(
    'refuses a %s of an unknown rule with 404 and of a finished one with 409',
    async (action) => {
      const service = await createService();
      repository.findManyForUpdate.mockResolvedValueOnce([]);

      await expect(service[action](USER_ID, 'unknown')).rejects.toMatchObject({
        status: HTTP_STATUS_CODE.NotFound,
        response: { code: ErrorCode.NotFound },
      });

      repository.findManyForUpdate.mockResolvedValueOnce([buildLockedRule({ status: finished })]);

      await expect(service[action](USER_ID, 'rule-1')).rejects.toMatchObject({
        status: HTTP_STATUS_CODE.Conflict,
        response: { code: ErrorCode.Conflict },
      });
    },
  );
});
