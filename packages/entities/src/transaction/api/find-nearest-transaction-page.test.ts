import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import type { TransactionsApi } from '@supertool/core/src/ports/backend-api';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import { findNearestTransactionPage } from './find-nearest-transaction-page';

vi.mock('server-only', () => ({}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect: vi.fn() }));

const FIRST_PAGE = 1;
const CURRENT_PAGE = 3;
const ROWS_OF_THREE_PAGES = 101;
const MONTH = { dateFrom: '2025-02-01', dateTo: '2025-02-28' };

const findAll = vi.fn<TransactionsApi['findAll']>();
const API = createFakeBackendApi({ transactions: { findAll } }).transactions;

const answerWithTotal = (total: number): void => {
  findAll.mockResolvedValue({ data: [], meta: { page: 1, limit: 1, total } });
};

const findPage = async (page: number): Promise<number> =>
  findNearestTransactionPage({ transactionsApi: API, ...MONTH, page, locale: 'en' });

afterEach(() => {
  vi.resetAllMocks();
});

describe('findNearestTransactionPage', () => {
  it.each([
    { name: 'the current page while it has rows', total: 51, page: 2, expected: 2 },
    { name: 'an earlier page than the last one', total: 101, page: 1, expected: 1 },
    { name: 'the last page when the current one has no rows', total: 100, page: 3, expected: 2 },
    { name: 'the first page when nothing is left', total: 0, page: 2, expected: 1 },
  ])('answers with $name', async ({ total, page, expected }) => {
    answerWithTotal(total);

    expect(await findPage(page)).toBe(expected);
  });

  it('counts the rows of the month that match the filters', async () => {
    answerWithTotal(ROWS_OF_THREE_PAGES);
    const filters = { type: 'expense', categoryId: 'food', search: 'coffee' } as const;

    await findNearestTransactionPage({
      transactionsApi: API,
      ...MONTH,
      ...filters,
      page: CURRENT_PAGE,
      locale: 'en',
    });

    expect(findAll).toHaveBeenCalledExactlyOnceWith({ ...MONTH, ...filters, page: 1, limit: 1 });
  });

  it('counts the rows of all months that match the filters when it gets no dates', async () => {
    answerWithTotal(ROWS_OF_THREE_PAGES);
    const filters = { type: 'expense', categoryId: 'food', search: 'coffee' } as const;

    await findNearestTransactionPage({
      transactionsApi: API,
      ...filters,
      page: CURRENT_PAGE,
      locale: 'en',
    });

    expect(findAll.mock.calls).toStrictEqual([[{ ...filters, page: 1, limit: 1 }]]);
  });

  it('answers with the first page when the rows cannot be counted', async () => {
    findAll.mockRejectedValue(new AppError({ code: UNKNOWN_ERROR_CODE, message: 'Down' }));

    expect(await findPage(CURRENT_PAGE)).toBe(FIRST_PAGE);
  });
});
