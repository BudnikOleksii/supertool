import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { CategoriesApi, UsersApi } from '@supertool/core/src/ports/backend-api';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { loadCategoryNewPage } from './load-category-new-page';
import {
  CATEGORY,
  FAILED_REQUEST_ERROR,
  LOCALE,
  PROFILE,
  PROFILE_WITHOUT_CURRENCY,
  REDIRECT_SIGNAL,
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

beforeEach(() => {
  getServerPorts.mockResolvedValue(PORTS);
  me.mockResolvedValue(PROFILE);
  redirect.mockImplementation(() => {
    throw REDIRECT_SIGNAL;
  });
});

afterEach(() => {
  vi.resetAllMocks();
});

describe('loadCategoryNewPage', () => {
  it('reads the categories for the form', async () => {
    findAllCategories.mockResolvedValue([CATEGORY]);

    expect(await loadCategoryNewPage({ locale: LOCALE })).toEqual({
      categoryListResult: { status: 'success', categoryList: [CATEGORY] },
      defaultCurrency: 'UAH',
    });
  });

  it('reports a failed read and stays on the page', async () => {
    findAllCategories.mockRejectedValue(FAILED_REQUEST_ERROR);

    expect(await loadCategoryNewPage({ locale: LOCALE })).toEqual({
      categoryListResult: { status: 'error' },
      defaultCurrency: 'UAH',
    });
    expect(redirect).not.toHaveBeenCalled();
  });

  it('has no default currency when the profile has none', async () => {
    me.mockResolvedValue(PROFILE_WITHOUT_CURRENCY);
    findAllCategories.mockResolvedValue([CATEGORY]);

    expect(await loadCategoryNewPage({ locale: LOCALE })).toHaveProperty('defaultCurrency', null);
  });
});
