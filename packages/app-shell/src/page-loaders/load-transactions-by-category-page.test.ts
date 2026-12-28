import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { TransactionsApi, UsersApi } from '@supertool/core/src/ports/backend-api';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { loadTransactionsByCategoryPage } from './load-transactions-by-category-page';
import {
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
const findAllTransactions = vi.fn<TransactionsApi['findAll']>();
const PORTS = createFakeServerPorts({
  backendApi: { transactions: { findAll: findAllTransactions }, users: { me } },
});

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

describe('loadTransactionsByCategoryPage', () => {
  it('takes the month from the address without a read', async () => {
    const searchParams = { period: '2024-12' };

    expect(await loadTransactionsByCategoryPage({ locale: LOCALE, searchParams })).toEqual({
      analyticsApi: PORTS.backendApi.analytics,
      period: '2024-12',
    });
    expect(findAllTransactions).not.toHaveBeenCalled();
  });

  it('opens the month of the latest transaction when the address has none', async () => {
    findAllTransactions.mockResolvedValue(LATEST_TRANSACTION_PAGE);

    expect(
      await loadTransactionsByCategoryPage({ locale: LOCALE, searchParams: {} }),
    ).toMatchObject({ period: '2025-02' });
  });

  it('opens the current month when the latest transaction cannot be read', async () => {
    findAllTransactions.mockRejectedValue(FAILED_REQUEST_ERROR);

    expect(
      await loadTransactionsByCategoryPage({ locale: LOCALE, searchParams: {} }),
    ).toMatchObject({
      period: '2026-06',
    });
    expect(redirect).not.toHaveBeenCalled();
  });
});
