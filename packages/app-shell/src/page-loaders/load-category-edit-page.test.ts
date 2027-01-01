import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { CategoriesApi, UsersApi } from '@supertool/core/src/ports/backend-api';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { loadCategoryEditPage } from './load-category-edit-page';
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

const OTHER_CATEGORY = { ...CATEGORY, id: 'category-2' };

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

describe('loadCategoryEditPage', () => {
  it('finds the category of the address', async () => {
    findAllCategories.mockResolvedValue([OTHER_CATEGORY, CATEGORY]);

    expect(await loadCategoryEditPage({ locale: LOCALE, id: CATEGORY.id })).toEqual({
      category: CATEGORY,
      categoryListResult: { status: 'success', categoryList: [OTHER_CATEGORY, CATEGORY] },
      defaultCurrency: 'UAH',
    });
  });

  it('goes back to the list when the category does not exist', async () => {
    findAllCategories.mockResolvedValue([OTHER_CATEGORY]);

    await expect(loadCategoryEditPage({ locale: LOCALE, id: CATEGORY.id })).rejects.toBe(
      REDIRECT_SIGNAL,
    );
    expect(redirect).toHaveBeenCalledExactlyOnceWith({ href: '/categories', locale: LOCALE });
  });

  it('does not take a failed read for a category that does not exist', async () => {
    findAllCategories.mockRejectedValue(FAILED_REQUEST_ERROR);

    expect(await loadCategoryEditPage({ locale: LOCALE, id: CATEGORY.id })).toEqual({
      category: undefined,
      categoryListResult: { status: 'error' },
      defaultCurrency: 'UAH',
    });
    expect(redirect).not.toHaveBeenCalled();
  });

  it('has no default currency when the profile has none', async () => {
    me.mockResolvedValue(PROFILE_WITHOUT_CURRENCY);
    findAllCategories.mockResolvedValue([CATEGORY]);

    expect(await loadCategoryEditPage({ locale: LOCALE, id: CATEGORY.id })).toHaveProperty(
      'defaultCurrency',
      null,
    );
  });
});
