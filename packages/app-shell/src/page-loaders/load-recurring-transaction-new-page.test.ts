import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { CategoriesApi, UsersApi } from '@supertool/core/src/ports/backend-api';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { loadRecurringTransactionNewPage } from './load-recurring-transaction-new-page';
import {
  CATEGORY,
  FAILED_REQUEST_ERROR,
  LOCALE,
  PROFILE,
  PROFILE_WITHOUT_CURRENCY,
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
const PORTS = createFakeServerPorts({
  backendApi: { categories: { findAll: findAllCategories }, users: { me } },
});
const LIST_QUERY = { status: 'paused', page: '3' };
const PARAMS = { locale: LOCALE, searchParams: LIST_QUERY };

beforeEach(() => {
  getServerPorts.mockResolvedValue(PORTS);
  me.mockResolvedValue(PROFILE);
  findAllCategories.mockResolvedValue([CATEGORY]);
});

afterEach(() => {
  vi.resetAllMocks();
});

describe('loadRecurringTransactionNewPage', () => {
  it('reads the categories and keeps the place in the list', async () => {
    expect(await loadRecurringTransactionNewPage(PARAMS)).toEqual({
      categoryListResult: { status: 'success', categoryList: [CATEGORY] },
      defaultCurrency: 'UAH',
      listQuery: LIST_QUERY,
    });
  });

  it('leaves out an unknown status and a page that is no page', async () => {
    expect(
      await loadRecurringTransactionNewPage({
        locale: LOCALE,
        searchParams: { status: 'unknown', page: '0' },
      }),
    ).toMatchObject({ listQuery: {} });
  });

  it('has no default currency when the profile has none', async () => {
    me.mockResolvedValue(PROFILE_WITHOUT_CURRENCY);

    expect(await loadRecurringTransactionNewPage(PARAMS)).toMatchObject({ defaultCurrency: null });
  });

  it('reports categories that cannot be read and stays on the page', async () => {
    findAllCategories.mockRejectedValue(FAILED_REQUEST_ERROR);

    expect(await loadRecurringTransactionNewPage(PARAMS)).toMatchObject({
      categoryListResult: { status: 'error' },
    });
    expect(redirect).not.toHaveBeenCalled();
  });
});
