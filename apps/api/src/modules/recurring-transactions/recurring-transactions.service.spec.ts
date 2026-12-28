import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { RECURRING_TRANSACTION_REFUSAL_REASON } from '@supertool/config/src/api-limits/recurring-transaction';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';

import type { CreateRecurringTransactionDto } from './dtos/create-recurring-transaction.dto';
import type { StoredRecurringTransaction } from './recurring-transactions.repository';

import { ENV } from '../../app/env.schema';
import { TransactionCategoriesService } from '../transaction-categories/transaction-categories.service';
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
  createdAt: '2026-01-05T00:00:00.000Z',
  updatedAt: '2026-01-05T00:00:00.000Z',
  ...change,
});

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

const repository = { findAllByUserId: vi.fn(), findOneByUserIdAndId: vi.fn(), create: vi.fn() };
const categoriesService = { findOne: vi.fn() };

const createService = async (timeZone = KYIV): Promise<RecurringTransactionsService> => {
  const moduleRef = await Test.createTestingModule({
    providers: [
      RecurringTransactionsService,
      { provide: RecurringTransactionsRepository, useValue: repository },
      { provide: TransactionCategoriesService, useValue: categoriesService },
      { provide: ENV, useValue: { APP_TIME_ZONE: timeZone } },
    ],
  }).compile();

  return moduleRef.get(RecurringTransactionsService);
};

const setNow = (moment: string): void => {
  vi.useFakeTimers({ now: new Date(moment), toFake: ['Date'] });
};

beforeEach(() => {
  vi.resetAllMocks();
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
      ...buildRule(),
      nextDate: '2027-03-05',
    });

    setNow('2027-03-06T10:00:00Z');

    expect(await service.findOne(USER_ID, 'rule-1')).toMatchObject({ nextDate: '2027-04-05' });
    expect(repository.findOneByUserIdAndId).toHaveBeenCalledWith(USER_ID, 'rule-1');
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
  it('stores the rule with the default values and answers with its next date', async () => {
    const service = await createService();
    categoriesService.findOne.mockResolvedValue({ type: 'expense' });
    repository.create.mockResolvedValue(buildRule());

    expect(await service.create(USER_ID, buildDto())).toEqual({
      ...buildRule(),
      nextDate: '2027-03-05',
    });
    expect(categoriesService.findOne).toHaveBeenCalledWith(USER_ID, 'category-id');
    expect(repository.create).toHaveBeenCalledWith({
      ...buildDto(),
      userId: USER_ID,
      note: '',
      endDate: null,
    });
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
