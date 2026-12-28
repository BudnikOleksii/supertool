import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { CategoryResponseDto } from '@supertool/core/src/api-contract/types.gen';
import type {
  CategoriesApi,
  RecurringTransactionsApi,
  UsersApi,
} from '@supertool/core/src/ports/backend-api';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';
import { prepareDeferred } from '@supertool/port-fakes/src/prepare-deferred';

import { loadRecurringTransactionEditPage } from './load-recurring-transaction-edit-page';
import {
  CATEGORY,
  FAILED_REQUEST_ERROR,
  LOCALE,
  PROFILE,
  NOT_FOUND_ERROR,
  RULE,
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
const findOne = vi.fn<RecurringTransactionsApi['findOne']>();
const PORTS = createFakeServerPorts({
  backendApi: {
    categories: { findAll: findAllCategories },
    recurringTransactions: { findOne },
    users: { me },
  },
});
const CATEGORY_LIST_RESULT = { status: 'success', categoryList: [CATEGORY] };
const LIST_QUERY = { status: 'paused', page: '3' };
const PARAMS = { locale: LOCALE, id: RULE.id, searchParams: LIST_QUERY };

beforeEach(() => {
  getServerPorts.mockResolvedValue(PORTS);
  me.mockResolvedValue(PROFILE);
  findAllCategories.mockResolvedValue([CATEGORY]);
  findOne.mockResolvedValue(RULE);
});

afterEach(() => {
  vi.resetAllMocks();
});

describe('loadRecurringTransactionEditPage', () => {
  it('reads the rule of the address and keeps the place in the list', async () => {
    expect(await loadRecurringTransactionEditPage(PARAMS)).toEqual({
      categoryListResult: CATEGORY_LIST_RESULT,
      recurringTransactionResult: { status: 'success', recurringTransaction: RULE },
      status: 'paused',
      listQuery: LIST_QUERY,
    });
    expect(findOne).toHaveBeenCalledExactlyOnceWith(RULE.id);
  });

  it('has no status without a filter', async () => {
    expect(await loadRecurringTransactionEditPage({ ...PARAMS, searchParams: {} })).toMatchObject({
      status: undefined,
      listQuery: {},
    });
  });

  it.each([
    ['does not exist', NOT_FOUND_ERROR, 'notFound'],
    ['cannot be read', FAILED_REQUEST_ERROR, 'error'],
  ])('stays on the page when the rule %s', async (_name, error, status) => {
    findOne.mockRejectedValue(error);

    expect(await loadRecurringTransactionEditPage(PARAMS)).toMatchObject({
      categoryListResult: CATEGORY_LIST_RESULT,
      recurringTransactionResult: { status },
    });
    expect(redirect).not.toHaveBeenCalled();
  });

  it('reports categories that cannot be read and stays on the page', async () => {
    findAllCategories.mockRejectedValue(FAILED_REQUEST_ERROR);

    expect(await loadRecurringTransactionEditPage(PARAMS)).toMatchObject({
      categoryListResult: { status: 'error' },
      recurringTransactionResult: { status: 'success' },
    });
    expect(redirect).not.toHaveBeenCalled();
  });

  it('starts both reads at the same time', async () => {
    const categories = prepareDeferred<CategoryResponseDto[]>();
    findAllCategories.mockReturnValue(categories.promise);

    const page = loadRecurringTransactionEditPage(PARAMS);
    await vi.waitFor(() => {
      expect(findOne).toHaveBeenCalledExactlyOnceWith(RULE.id);
    });
    categories.resolve([CATEGORY]);

    expect(await page).toMatchObject({ categoryListResult: CATEGORY_LIST_RESULT });
  });
});
