import { afterEach, describe, expect, it, vi } from 'vitest';

import { MAX_BULK_DELETE_IDS } from '@supertool/config/src/api-limits/transaction-bulk';
import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { TransactionsApi } from '@supertool/core/src/ports/backend-api';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import type { BulkDeleteView } from '../model/bulk-delete-result';

import { createBulkDeleteTransactionsAction } from './create-bulk-delete-transactions-action';

const { revalidatePath } = vi.hoisted(() => ({ revalidatePath: vi.fn() }));

vi.mock('server-only', () => ({}));

vi.mock('next/cache', () => ({ revalidatePath }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect: vi.fn() }));

const OVER_CAP_EXTRA = 1;
const NOTHING_LEFT = 0;
const FULL_PAGE = 50;
const ONE_ROW_AFTER_A_PAGE = 51;
const ID_LIST = ['a', 'b'];
const FAILED_LIST = [{ id: 'b', reason: 'NOT_FOUND' }] as const;
const BY_DATE_VIEW: BulkDeleteView = {
  kind: 'byDate',
  period: '2025-02',
  isAllMonths: false,
  type: 'expense',
  categoryId: 'food',
  search: 'coffee',
  page: 2,
  locale: 'en',
};
const BY_CATEGORY_VIEW: BulkDeleteView = {
  kind: 'byCategory',
  period: '2025-02',
  categoryId: 'cat-1',
  page: 2,
  locale: 'en',
};
const VIEW_LIST = [
  {
    name: 'the list by date',
    view: BY_DATE_VIEW,
    path: '/transactions',
    filters: { type: 'expense', categoryId: 'food', search: 'coffee' },
  },
  {
    name: 'one category',
    view: BY_CATEGORY_VIEW,
    path: '/transactions/by-category/cat-1',
    filters: { categoryId: 'cat-1' },
  },
];

const bulkDelete = vi.fn<TransactionsApi['bulkDelete']>();
const findAll = vi.fn<TransactionsApi['findAll']>();
const bulkDeleteTransactions = createBulkDeleteTransactionsAction(
  createFakeServerPorts({ backendApi: { transactions: { bulkDelete, findAll } } }),
);

const buildIdList = (size: number): string[] =>
  Array.from({ length: size }, (_value, index) => `id-${String(index)}`);

const answerWithRemaining = (total: number): void => {
  findAll.mockResolvedValue({ data: [], meta: { page: 1, limit: 1, total } });
};

afterEach(() => {
  vi.resetAllMocks();
});

describe.each(VIEW_LIST)('a bulk delete in $name', ({ view, path, filters }) => {
  it('stays on the page while it has rows, and refreshes the view', async () => {
    bulkDelete.mockResolvedValue({ deletedCount: 2, failedList: [] });
    answerWithRemaining(ONE_ROW_AFTER_A_PAGE);

    expect(await bulkDeleteTransactions({ idList: ID_LIST, view })).toEqual({
      status: 'success',
      deletedCount: 2,
      failedList: [],
      page: 2,
    });
    expect(bulkDelete).toHaveBeenCalledExactlyOnceWith({ idList: ID_LIST });
    expect(revalidatePath.mock.calls).toEqual([[path]]);
  });

  it('counts the rows of the month that the view shows', async () => {
    bulkDelete.mockResolvedValue({ deletedCount: 2, failedList: [] });
    answerWithRemaining(ONE_ROW_AFTER_A_PAGE);

    await bulkDeleteTransactions({ idList: ID_LIST, view });

    expect(findAll).toHaveBeenCalledExactlyOnceWith({
      dateFrom: '2025-02-01',
      dateTo: '2025-02-28',
      page: 1,
      limit: 1,
      ...filters,
    });
  });

  it('names the last page when the current one is empty, and leaves the refresh to the browser', async () => {
    bulkDelete.mockResolvedValue({ deletedCount: 1, failedList: [...FAILED_LIST] });
    answerWithRemaining(FULL_PAGE);

    expect(await bulkDeleteTransactions({ idList: ID_LIST, view })).toEqual({
      status: 'success',
      deletedCount: 1,
      failedList: FAILED_LIST,
      page: 1,
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('refreshes the first page when nothing is left', async () => {
    bulkDelete.mockResolvedValue({ deletedCount: 1, failedList: [...FAILED_LIST] });
    answerWithRemaining(NOTHING_LEFT);

    expect(
      await bulkDeleteTransactions({ idList: ID_LIST, view: { ...view, page: 1 } }),
    ).toMatchObject({ status: 'success', page: 1 });
    expect(revalidatePath.mock.calls).toEqual([[path]]);
  });
});

describe('a bulk delete in all months', () => {
  const ALL_MONTHS_VIEW: BulkDeleteView = { ...BY_DATE_VIEW, isAllMonths: true };

  it.each([
    { name: 'stays on the page while it has rows', total: ONE_ROW_AFTER_A_PAGE, page: 2 },
    { name: 'names the page before when the last page is empty', total: FULL_PAGE, page: 1 },
  ])('$name, counted over every month with the filters', async ({ total, page }) => {
    bulkDelete.mockResolvedValue({ deletedCount: 2, failedList: [] });
    answerWithRemaining(total);

    expect(await bulkDeleteTransactions({ idList: ID_LIST, view: ALL_MONTHS_VIEW })).toMatchObject({
      status: 'success',
      page,
    });
    expect(findAll.mock.calls).toStrictEqual([
      [{ page: 1, limit: 1, type: 'expense', categoryId: 'food', search: 'coffee' }],
    ]);
  });
});

describe('a bulk delete that deletes no transaction', () => {
  it('leaves the list alone when every one was gone', async () => {
    bulkDelete.mockResolvedValue({ deletedCount: 0, failedList: [...FAILED_LIST] });

    expect(await bulkDeleteTransactions({ idList: ['b'], view: BY_DATE_VIEW })).toEqual({
      status: 'success',
      deletedCount: 0,
      failedList: FAILED_LIST,
      page: 2,
    });
    expect(findAll).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it.each([
    [ErrorCode.Unauthorized, { message: 'Refused' }],
    [UNKNOWN_ERROR_CODE, {}],
  ] as const)(
    'answers the error %s of the API and leaves the list alone',
    async (code, details) => {
      bulkDelete.mockRejectedValue(new AppError({ code, message: 'Refused' }));

      expect(await bulkDeleteTransactions({ idList: ID_LIST, view: BY_DATE_VIEW })).toEqual({
        status: 'error',
        code,
        ...details,
      });
      expect(findAll).not.toHaveBeenCalled();
      expect(revalidatePath).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['an empty list', NOTHING_LEFT],
    ['a list over the limit', MAX_BULK_DELETE_IDS + OVER_CAP_EXTRA],
  ])('refuses %s without a request', async (_name, size) => {
    expect(await bulkDeleteTransactions({ idList: buildIdList(size), view: BY_DATE_VIEW })).toEqual(
      { status: 'error', code: 'VALIDATION_ERROR' },
    );
    expect(bulkDelete).not.toHaveBeenCalled();
  });
});
