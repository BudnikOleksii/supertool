import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { BackendApi } from '@supertool/core/src/ports/backend-api';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { deleteTransaction } from './delete-transaction';

const { redirect, revalidatePath, fetchTransactions } = vi.hoisted(() => ({
  redirect: vi.fn(),
  revalidatePath: vi.fn(),
  fetchTransactions: vi.fn(),
}));

vi.mock('next/cache', () => ({ revalidatePath }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect }));

vi.mock('@supertool/app-shell/src/composition/create-server-ports', () => ({
  createServerPorts: async () => PORTS,
}));

vi.mock('./fetch-transactions', () => ({ fetchTransactions }));

const remove = vi.fn<BackendApi['transactions']['remove']>();
const PORTS = createFakeServerPorts({ backendApi: { transactions: { remove } } });

const mockTransactionsTotal = (total: number): void => {
  fetchTransactions.mockResolvedValue({ status: 'success', transactions: { meta: { total } } });
};

const TRANSACTION_ID = 'transaction-1';
const PERIOD = '2025-02';
const CURRENT_PAGE = 2;
const LOCALE = 'en';
const SINGLE_PAGE_TOTAL = 10;
const TWO_PAGE_TOTAL = 60;
const VIEW = {
  type: 'expense',
  categoryId: 'category-1',
  sortBy: 'amount',
  sortOrder: 'asc',
} as const;

describe('deleteTransaction', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('removes the transaction, revalidates, and clamps to the last non-empty page on success', async () => {
    remove.mockResolvedValue(undefined);
    mockTransactionsTotal(SINGLE_PAGE_TOTAL);

    await deleteTransaction({
      id: TRANSACTION_ID,
      period: PERIOD,
      page: CURRENT_PAGE,
      locale: LOCALE,
      view: VIEW,
    });

    expect(remove).toHaveBeenCalledWith(TRANSACTION_ID);
    expect(revalidatePath).toHaveBeenCalledWith('/transactions');
    expect(redirect).toHaveBeenCalledWith({
      href: {
        pathname: '/transactions',
        query: {
          period: PERIOD,
          type: 'expense',
          categoryId: 'category-1',
          sortBy: 'amount',
          sortOrder: 'asc',
        },
      },
      locale: LOCALE,
    });
  });

  it('keeps the user on the current page when it is still within range', async () => {
    remove.mockResolvedValue(undefined);
    mockTransactionsTotal(TWO_PAGE_TOTAL);

    await deleteTransaction({
      id: TRANSACTION_ID,
      period: PERIOD,
      page: CURRENT_PAGE,
      locale: LOCALE,
      view: VIEW,
    });

    expect(redirect).toHaveBeenCalledWith({
      href: {
        pathname: '/transactions',
        query: {
          period: PERIOD,
          page: '2',
          type: 'expense',
          categoryId: 'category-1',
          sortBy: 'amount',
          sortOrder: 'asc',
        },
      },
      locale: LOCALE,
    });
  });

  it('maps an API NOT_FOUND error to an error ActionState and does not redirect', async () => {
    remove.mockRejectedValue(
      new AppError({ code: ErrorCode.NotFound, message: 'Transaction not found' }),
    );

    const actual = await deleteTransaction({
      id: TRANSACTION_ID,
      period: PERIOD,
      page: CURRENT_PAGE,
      locale: LOCALE,
      view: VIEW,
    });

    expect(actual).toEqual({
      status: 'error',
      code: 'NOT_FOUND',
      message: 'Transaction not found',
    });
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });
});
