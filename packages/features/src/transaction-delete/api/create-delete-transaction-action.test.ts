import { afterEach, describe, expect, it, vi } from 'vitest';

import { DEFAULT_PAGE_SIZE } from '@supertool/config/src/api-limits/pagination';
import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { BackendApi } from '@supertool/core/src/ports/backend-api';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import type { DeleteTransactionInput } from './create-delete-transaction-action';

import { createDeleteTransactionAction } from './create-delete-transaction-action';

const { redirect, revalidatePath } = vi.hoisted(() => ({
  redirect: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('server-only', () => ({}));

vi.mock('next/cache', () => ({ revalidatePath }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect }));

const remove = vi.fn<BackendApi['transactions']['remove']>();
const findAll = vi.fn<BackendApi['transactions']['findAll']>();
const deleteTransaction = createDeleteTransactionAction(
  createFakeServerPorts({ backendApi: { transactions: { remove, findAll } } }),
);

const EMPTY_TOTAL = 0;
const INPUT: DeleteTransactionInput = {
  id: 'transaction-1',
  period: '2025-02',
  page: 3,
  locale: 'en',
  view: {
    type: 'expense',
    categoryId: 'category-1',
    search: 'coffee',
    sortBy: 'amount',
    sortOrder: 'asc',
  },
};
const VIEW_QUERY = {
  period: '2025-02',
  type: 'expense',
  categoryId: 'category-1',
  search: 'coffee',
  sortBy: 'amount',
  sortOrder: 'asc',
};

const mockRemainingTotal = (total: number): void => {
  remove.mockResolvedValue(undefined);
  findAll.mockResolvedValue({ data: [], meta: { page: 1, limit: 1, total } });
};

describe('createDeleteTransactionAction', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('deletes the transaction, refreshes the list and returns to the same view', async () => {
    mockRemainingTotal(DEFAULT_PAGE_SIZE * INPUT.page);

    await deleteTransaction(INPUT);

    expect(remove).toHaveBeenCalledExactlyOnceWith('transaction-1');
    expect(revalidatePath).toHaveBeenCalledExactlyOnceWith('/transactions');
    expect(redirect).toHaveBeenCalledExactlyOnceWith({
      href: { pathname: '/transactions', query: { ...VIEW_QUERY, page: '3' } },
      locale: 'en',
    });
  });

  it('counts the pages of the filtered list, not of the whole month', async () => {
    mockRemainingTotal(DEFAULT_PAGE_SIZE);

    await deleteTransaction(INPUT);

    expect(findAll).toHaveBeenCalledExactlyOnceWith({
      dateFrom: '2025-02-01',
      dateTo: '2025-02-28',
      page: 1,
      limit: 1,
      type: 'expense',
      categoryId: 'category-1',
      search: 'coffee',
    });
  });

  it.each([
    [
      'the last page that still has rows',
      DEFAULT_PAGE_SIZE + DEFAULT_PAGE_SIZE,
      { ...VIEW_QUERY, page: '2' },
    ],
    ['the first page when nothing is left', EMPTY_TOTAL, VIEW_QUERY],
  ])('returns to %s', async (_name, total, query) => {
    mockRemainingTotal(total);

    await deleteTransaction(INPUT);

    expect(redirect).toHaveBeenCalledExactlyOnceWith({
      href: { pathname: '/transactions', query },
      locale: 'en',
    });
  });

  it('returns to the first page when the rows cannot be counted', async () => {
    remove.mockResolvedValue(undefined);
    findAll.mockRejectedValue(new AppError({ code: ErrorCode.InternalError, message: 'Down' }));

    await deleteTransaction(INPUT);

    expect(revalidatePath).toHaveBeenCalledOnce();
    expect(redirect).toHaveBeenCalledExactlyOnceWith({
      href: { pathname: '/transactions', query: VIEW_QUERY },
      locale: 'en',
    });
  });

  it('answers a failed delete with its code and stays on the page', async () => {
    remove.mockRejectedValue(
      new AppError({ code: ErrorCode.NotFound, message: 'Transaction not found' }),
    );

    expect(await deleteTransaction(INPUT)).toEqual({
      status: 'error',
      code: 'NOT_FOUND',
      message: 'Transaction not found',
    });
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });
});
