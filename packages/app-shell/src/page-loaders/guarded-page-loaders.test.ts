import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { BackendApi, UsersApi } from '@supertool/core/src/ports/backend-api';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { loadCategoryEditPage } from './load-category-edit-page';
import { loadCategoryNewPage } from './load-category-new-page';
import { loadCategoryTransactionsPage } from './load-category-transactions-page';
import { loadDashboardPage } from './load-dashboard-page';
import { loadRecurringTransactionEditPage } from './load-recurring-transaction-edit-page';
import { loadRecurringTransactionNewPage } from './load-recurring-transaction-new-page';
import { loadRecurringTransactionsPage } from './load-recurring-transactions-page';
import { loadTransactionEditPage } from './load-transaction-edit-page';
import { loadTransactionNewPage } from './load-transaction-new-page';
import { loadTransactionsByCategoryPage } from './load-transactions-by-category-page';
import { loadTransactionsPage } from './load-transactions-page';
import {
  CATEGORY,
  LOCALE,
  NEW_USER_PROFILE,
  PROFILE,
  REDIRECT_SIGNAL,
  RULE,
  SIGNED_OUT_ERROR,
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
const read = vi.fn<() => Promise<never>>();
const BACKEND_API_OVERRIDES = {
  categories: { findAll: read },
  transactions: { findAll: read, findOne: read },
  recurringTransactions: { findAll: read, findOne: read },
  users: { me },
} satisfies { [Tag in keyof BackendApi]?: Partial<BackendApi[Tag]> };

const LIST_PARAMS = { locale: LOCALE, searchParams: {} };

const READING_LOADER_LIST = [
  ['loadCategoryNewPage', async () => loadCategoryNewPage({ locale: LOCALE })],
  ['loadCategoryEditPage', async () => loadCategoryEditPage({ locale: LOCALE, id: CATEGORY.id })],
  ['loadDashboardPage', async () => loadDashboardPage(LIST_PARAMS)],
  ['loadTransactionsPage', async () => loadTransactionsPage(LIST_PARAMS)],
  ['loadTransactionsByCategoryPage', async () => loadTransactionsByCategoryPage(LIST_PARAMS)],
  ['loadCategoryTransactionsPage', async () => loadCategoryTransactionsPage(LIST_PARAMS)],
  ['loadTransactionNewPage', async () => loadTransactionNewPage(LIST_PARAMS)],
  [
    'loadTransactionEditPage',
    async () => loadTransactionEditPage({ ...LIST_PARAMS, id: TRANSACTION.id }),
  ],
  ['loadRecurringTransactionNewPage', async () => loadRecurringTransactionNewPage(LIST_PARAMS)],
  [
    'loadRecurringTransactionEditPage',
    async () => loadRecurringTransactionEditPage({ ...LIST_PARAMS, id: RULE.id }),
  ],
] satisfies [string, () => Promise<unknown>][];

const GUARDED_LOADER_LIST = [
  ...READING_LOADER_LIST,
  ['loadRecurringTransactionsPage', async () => loadRecurringTransactionsPage(LIST_PARAMS)],
] satisfies [string, () => Promise<unknown>][];

describe('page loaders behind the guard', () => {
  beforeEach(() => {
    getServerPorts.mockResolvedValue(createFakeServerPorts({ backendApi: BACKEND_API_OVERRIDES }));
    redirect.mockImplementation(() => {
      throw REDIRECT_SIGNAL;
    });
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  it.each(GUARDED_LOADER_LIST)(
    '%s opens the sign-in for a visitor before it reads anything else',
    async (_name, loadPage) => {
      me.mockRejectedValue(SIGNED_OUT_ERROR);

      await expect(loadPage()).rejects.toBe(REDIRECT_SIGNAL);
      expect(redirect).toHaveBeenCalledExactlyOnceWith({ href: '/sign-in', locale: LOCALE });
      expect(read).not.toHaveBeenCalled();
    },
  );

  it.each(GUARDED_LOADER_LIST)(
    '%s opens the onboarding for a new user before it reads anything else',
    async (_name, loadPage) => {
      me.mockResolvedValue(NEW_USER_PROFILE);

      await expect(loadPage()).rejects.toBe(REDIRECT_SIGNAL);
      expect(redirect).toHaveBeenCalledExactlyOnceWith({ href: '/onboarding', locale: LOCALE });
      expect(read).not.toHaveBeenCalled();
    },
  );

  it.each(READING_LOADER_LIST)(
    '%s opens the sign-in when the session ends before a read',
    async (_name, loadPage) => {
      me.mockResolvedValue(PROFILE);
      read.mockRejectedValue(SIGNED_OUT_ERROR);

      await expect(loadPage()).rejects.toBe(REDIRECT_SIGNAL);
      expect(redirect).toHaveBeenCalledWith({ href: '/sign-in', locale: LOCALE });
    },
  );
});
