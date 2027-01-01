import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { CategoryResponseDto } from '@supertool/core/src/api-contract/types.gen';
import type {
  CategoriesApi,
  TransactionsApi,
  UsersApi,
} from '@supertool/core/src/ports/backend-api';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';
import { prepareDeferred } from '@supertool/port-fakes/src/prepare-deferred';

import { loadTransactionEditPage } from './load-transaction-edit-page';
import {
  CATEGORY,
  FAILED_REQUEST_ERROR,
  LOCALE,
  NOT_FOUND_ERROR,
  PROFILE,
  PROFILE_WITHOUT_CURRENCY,
  REDIRECT_SIGNAL,
  TRANSACTION,
} from './test-support/page-loader-fixtures';

const { getServerPorts, redirect } = vi.hoisted(() => ({
  getServerPorts: vi.fn<() => Promise<ServerPorts>>(),
  redirect: vi.fn(),
}));

vi.mock('server-only', () => ({}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect }));

vi.mock('../composition/get-server-ports', () => ({ getServerPorts }));

const me = vi.fn<UsersApi['me']>();
const findAllCategories = vi.fn<CategoriesApi['findAll']>();
const findOne = vi.fn<TransactionsApi['findOne']>();
const PORTS = createFakeServerPorts({
  backendApi: {
    categories: { findAll: findAllCategories },
    transactions: { findOne },
    users: { me },
  },
});
const CATEGORY_LIST_RESULT = { status: 'success', categoryList: [CATEGORY] };
const LIST_QUERY = {
  period: '2025-02',
  page: '3',
  type: 'expense',
  sortBy: 'amount',
  sortOrder: 'asc',
};
const ALL_MONTHS_QUERY = { ...LIST_QUERY, allMonths: 'true' };
const VIEW = {
  type: 'expense',
  categoryId: undefined,
  search: undefined,
  sortBy: 'amount',
  sortOrder: 'asc',
};
const PARAMS = { locale: LOCALE, id: TRANSACTION.id, searchParams: LIST_QUERY };

beforeEach(() => {
  getServerPorts.mockResolvedValue(PORTS);
  me.mockResolvedValue(PROFILE);
  findAllCategories.mockResolvedValue([CATEGORY]);
  findOne.mockResolvedValue(TRANSACTION);
  redirect.mockImplementation(() => {
    throw REDIRECT_SIGNAL;
  });
});

afterEach(() => {
  vi.resetAllMocks();
});

describe('loadTransactionEditPage', () => {
  it('reads the transaction of the address and keeps the place in the list', async () => {
    expect(await loadTransactionEditPage(PARAMS)).toEqual({
      categoryListResult: CATEGORY_LIST_RESULT,
      transactionResult: { status: 'success', transaction: TRANSACTION },
      defaultCurrency: 'UAH',
      view: VIEW,
      listQuery: LIST_QUERY,
    });
    expect(findOne).toHaveBeenCalledExactlyOnceWith(TRANSACTION.id);
  });

  it('has no default currency when the profile has none', async () => {
    me.mockResolvedValue(PROFILE_WITHOUT_CURRENCY);

    expect(await loadTransactionEditPage(PARAMS)).toMatchObject({ defaultCurrency: null });
  });

  it('goes back to the place in the list when the transaction does not exist', async () => {
    findOne.mockRejectedValue(NOT_FOUND_ERROR);

    await expect(loadTransactionEditPage(PARAMS)).rejects.toBe(REDIRECT_SIGNAL);
    expect(redirect).toHaveBeenCalledExactlyOnceWith({
      href: { pathname: '/transactions', query: LIST_QUERY },
      locale: LOCALE,
    });
  });

  it('keeps the place in all months', async () => {
    expect(
      await loadTransactionEditPage({ ...PARAMS, searchParams: ALL_MONTHS_QUERY }),
    ).toMatchObject({ view: VIEW, listQuery: ALL_MONTHS_QUERY });
  });

  it('goes back to the place in all months when the transaction does not exist', async () => {
    findOne.mockRejectedValue(NOT_FOUND_ERROR);

    await expect(
      loadTransactionEditPage({ ...PARAMS, searchParams: ALL_MONTHS_QUERY }),
    ).rejects.toBe(REDIRECT_SIGNAL);
    expect(redirect).toHaveBeenCalledExactlyOnceWith({
      href: { pathname: '/transactions', query: ALL_MONTHS_QUERY },
      locale: LOCALE,
    });
  });

  it('does not take a failed read for a transaction that does not exist', async () => {
    findOne.mockRejectedValue(FAILED_REQUEST_ERROR);

    expect(await loadTransactionEditPage(PARAMS)).toMatchObject({
      categoryListResult: CATEGORY_LIST_RESULT,
      transactionResult: { status: 'error' },
    });
    expect(redirect).not.toHaveBeenCalled();
  });

  it('reports categories that cannot be read and stays on the page', async () => {
    findAllCategories.mockRejectedValue(FAILED_REQUEST_ERROR);

    expect(await loadTransactionEditPage(PARAMS)).toMatchObject({
      categoryListResult: { status: 'error' },
      transactionResult: { status: 'success' },
    });
    expect(redirect).not.toHaveBeenCalled();
  });

  it('starts both reads at the same time', async () => {
    const categories = prepareDeferred<CategoryResponseDto[]>();
    findAllCategories.mockReturnValue(categories.promise);
    findOne.mockResolvedValue(TRANSACTION);

    const page = loadTransactionEditPage(PARAMS);
    await vi.waitFor(() => {
      expect(findOne).toHaveBeenCalledExactlyOnceWith(TRANSACTION.id);
    });
    categories.resolve([CATEGORY]);

    expect(await page).toMatchObject({ categoryListResult: CATEGORY_LIST_RESULT });
  });
});
