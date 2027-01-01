import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { TransactionListResponseDto } from '@supertool/core/src/api-contract/types.gen';
import type {
  CategoriesApi,
  TransactionsApi,
  UsersApi,
} from '@supertool/core/src/ports/backend-api';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';
import { prepareDeferred } from '@supertool/port-fakes/src/prepare-deferred';

import { loadTransactionsPage } from './load-transactions-page';
import {
  CATEGORY,
  FAILED_REQUEST_ERROR,
  LATEST_TRANSACTION_PAGE,
  LOCALE,
  PROFILE,
  REDIRECT_SIGNAL,
} from './test-support/page-loader-fixtures';

const { getServerPorts, redirect } = vi.hoisted(() => ({
  getServerPorts: vi.fn<() => Promise<ServerPorts>>(),
  redirect: vi.fn(),
}));

vi.mock('server-only', () => ({}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect }));

vi.mock('../composition/get-server-ports', () => ({ getServerPorts }));

const CURRENT_DAY = new Date('2026-06-15T12:00:00.000Z');

const me = vi.fn<UsersApi['me']>();
const findAllCategories = vi.fn<CategoriesApi['findAll']>();
const findAllTransactions = vi.fn<TransactionsApi['findAll']>();
const PORTS = createFakeServerPorts({
  backendApi: {
    categories: { findAll: findAllCategories },
    transactions: { findAll: findAllTransactions },
    users: { me },
  },
});
const CATEGORY_LIST_RESULT = { status: 'success', categoryList: [CATEGORY] };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(CURRENT_DAY);
  getServerPorts.mockResolvedValue(PORTS);
  me.mockResolvedValue(PROFILE);
  redirect.mockImplementation(() => {
    throw REDIRECT_SIGNAL;
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.resetAllMocks();
});

describe('loadTransactionsPage', () => {
  it('reads the address and the categories', async () => {
    findAllCategories.mockResolvedValue([CATEGORY]);

    const searchParams = { period: '2024-12', page: '3', type: 'expense', sortBy: 'amount' };

    expect(await loadTransactionsPage({ locale: LOCALE, searchParams })).toEqual({
      transactionsApi: PORTS.backendApi.transactions,
      categoryListResult: CATEGORY_LIST_RESULT,
      params: {
        period: '2024-12',
        isAllMonths: false,
        page: 3,
        type: 'expense',
        categoryId: undefined,
        search: undefined,
        sortBy: 'amount',
        sortOrder: 'desc',
      },
    });
    expect(findAllTransactions).not.toHaveBeenCalled();
  });

  it('opens the month of the latest transaction, and reads the categories after it', async () => {
    const latestTransaction = prepareDeferred<TransactionListResponseDto>();
    findAllTransactions.mockReturnValue(latestTransaction.promise);
    findAllCategories.mockResolvedValue([CATEGORY]);

    const page = loadTransactionsPage({ locale: LOCALE, searchParams: {} });
    await vi.waitFor(() => {
      expect(findAllTransactions).toHaveBeenCalledOnce();
    });
    expect(findAllCategories).not.toHaveBeenCalled();
    latestTransaction.resolve(LATEST_TRANSACTION_PAGE);

    expect(await page).toMatchObject({
      params: { period: '2025-02' },
    });
    expect(findAllCategories).toHaveBeenCalledOnce();
  });

  it('opens the current month when the latest transaction cannot be read', async () => {
    findAllTransactions.mockRejectedValue(FAILED_REQUEST_ERROR);
    findAllCategories.mockResolvedValue([CATEGORY]);

    expect(await loadTransactionsPage({ locale: LOCALE, searchParams: {} })).toMatchObject({
      params: { period: '2026-06' },
    });
    expect(redirect).not.toHaveBeenCalled();
  });

  it('reports categories that cannot be read and stays on the page', async () => {
    findAllCategories.mockRejectedValue(FAILED_REQUEST_ERROR);

    expect(
      await loadTransactionsPage({ locale: LOCALE, searchParams: { period: '2024-12' } }),
    ).toMatchObject({ categoryListResult: { status: 'error' } });
    expect(redirect).not.toHaveBeenCalled();
  });
});
