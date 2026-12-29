import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import type { RecurringTransactionsApi } from '@supertool/core/src/ports/backend-api';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import { findNearestRecurringTransactionPage } from './find-nearest-recurring-transaction-page';

vi.mock('server-only', () => ({}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect: vi.fn() }));

const DEFAULT_LIMIT = 50;
const FIRST_PAGE = 1;
const CURRENT_PAGE = 3;
const TOTAL_WITHOUT_FILTER = 101;
const TOTAL_OF_PAUSED = 50;

const findAll = vi.fn<RecurringTransactionsApi['findAll']>();
const API = createFakeBackendApi({ recurringTransactions: { findAll } }).recurringTransactions;

const answerWithTotal = (total: number, totalOfPaused = total): void => {
  findAll.mockImplementation(async ({ page = FIRST_PAGE, limit = DEFAULT_LIMIT, status }) => ({
    data: [],
    meta: { page, limit, total: status === undefined ? total : totalOfPaused },
  }));
};

const findPage = async (page: number, status?: 'paused'): Promise<number> =>
  findNearestRecurringTransactionPage({
    recurringTransactionsApi: API,
    status,
    page,
    locale: 'en',
  });

afterEach(() => {
  vi.resetAllMocks();
});

describe('findNearestRecurringTransactionPage', () => {
  it.each([
    { name: 'the current page while it has rows', total: 51, page: 2, expected: 2 },
    { name: 'an earlier page than the last one', total: 101, page: 1, expected: 1 },
    { name: 'the last page when the current one has no rows', total: 50, page: 2, expected: 1 },
    { name: 'the last page from a page far after it', total: 60, page: 9, expected: 2 },
    { name: 'the first page when nothing is left', total: 0, page: 2, expected: 1 },
  ])('answers with $name', async ({ total, page, expected }) => {
    answerWithTotal(total);

    expect(await findPage(page)).toBe(expected);
  });

  it('counts the pages of the filtered list', async () => {
    answerWithTotal(TOTAL_WITHOUT_FILTER, TOTAL_OF_PAUSED);

    expect(await findPage(CURRENT_PAGE)).toBe(CURRENT_PAGE);
    expect(await findPage(CURRENT_PAGE, 'paused')).toBe(FIRST_PAGE);
    expect(findAll).toHaveBeenLastCalledWith({ page: 1, limit: 1, status: 'paused' });
  });

  it('answers with the current page when the list cannot be read', async () => {
    findAll.mockRejectedValue(new AppError({ code: UNKNOWN_ERROR_CODE, message: 'Down' }));

    expect(await findPage(CURRENT_PAGE)).toBe(CURRENT_PAGE);
  });
});
