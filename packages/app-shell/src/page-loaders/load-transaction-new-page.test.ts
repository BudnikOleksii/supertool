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

import { loadTransactionNewPage } from './load-transaction-new-page';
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
const COPY_PARAMS = { locale: LOCALE, searchParams: { copyFrom: TRANSACTION.id } };

beforeEach(() => {
  getServerPorts.mockResolvedValue(PORTS);
  me.mockResolvedValue(PROFILE);
  findAllCategories.mockResolvedValue([CATEGORY]);
  redirect.mockImplementation(() => {
    throw REDIRECT_SIGNAL;
  });
});

afterEach(() => {
  vi.resetAllMocks();
});

describe('loadTransactionNewPage', () => {
  it('prepares a blank form with the place in the list', async () => {
    expect(await loadTransactionNewPage({ locale: LOCALE, searchParams: LIST_QUERY })).toEqual({
      categoryListResult: CATEGORY_LIST_RESULT,
      copyFromResult: null,
      defaultCurrency: 'UAH',
      view: VIEW,
      listQuery: LIST_QUERY,
    });
  });

  it('keeps the place in all months', async () => {
    expect(
      await loadTransactionNewPage({ locale: LOCALE, searchParams: ALL_MONTHS_QUERY }),
    ).toMatchObject({ view: VIEW, listQuery: ALL_MONTHS_QUERY });
  });

  it('has no default currency when the profile has none', async () => {
    me.mockResolvedValue(PROFILE_WITHOUT_CURRENCY);

    expect(await loadTransactionNewPage({ locale: LOCALE, searchParams: {} })).toMatchObject({
      defaultCurrency: null,
    });
  });

  it.each([[' '], [['transaction-1', 'transaction-2']]])(
    'reads no transaction to copy for the value %j',
    async (copyFrom) => {
      expect(
        await loadTransactionNewPage({ locale: LOCALE, searchParams: { copyFrom } }),
      ).toMatchObject({ copyFromResult: null });
      expect(findOne).not.toHaveBeenCalled();
    },
  );
});

describe('loadTransactionNewPage with a transaction to copy', () => {
  it('reads the transaction', async () => {
    findOne.mockResolvedValue(TRANSACTION);

    expect(await loadTransactionNewPage(COPY_PARAMS)).toMatchObject({
      copyFromResult: { status: 'success', transaction: TRANSACTION },
    });
  });

  it.each([
    ['no longer exists', NOT_FOUND_ERROR, 'notFound'],
    ['cannot be read', FAILED_REQUEST_ERROR, 'error'],
  ])('stays on the page when it %s', async (_name, error, status) => {
    findOne.mockRejectedValue(error);

    expect(await loadTransactionNewPage(COPY_PARAMS)).toMatchObject({
      categoryListResult: CATEGORY_LIST_RESULT,
      copyFromResult: { status },
    });
    expect(redirect).not.toHaveBeenCalled();
  });

  it('reports categories that cannot be read and stays on the page', async () => {
    findAllCategories.mockRejectedValue(FAILED_REQUEST_ERROR);
    findOne.mockResolvedValue(TRANSACTION);

    expect(await loadTransactionNewPage(COPY_PARAMS)).toMatchObject({
      categoryListResult: { status: 'error' },
      copyFromResult: { status: 'success' },
    });
    expect(redirect).not.toHaveBeenCalled();
  });

  it('starts both reads at the same time', async () => {
    const categories = prepareDeferred<CategoryResponseDto[]>();
    findAllCategories.mockReturnValue(categories.promise);
    findOne.mockResolvedValue(TRANSACTION);

    const page = loadTransactionNewPage(COPY_PARAMS);
    await vi.waitFor(() => {
      expect(findOne).toHaveBeenCalledExactlyOnceWith(TRANSACTION.id);
    });
    categories.resolve([CATEGORY]);

    expect(await page).toMatchObject({ categoryListResult: CATEGORY_LIST_RESULT });
  });
});
