import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { TransactionsApi, UsersApi } from '@supertool/core/src/ports/backend-api';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { loadDashboardPage } from './load-dashboard-page';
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
const SCREEN_PORTS = {
  analyticsApi: PORTS.backendApi.analytics,
  transactionsApi: PORTS.backendApi.transactions,
};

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

describe('loadDashboardPage', () => {
  it('takes the range and the type from the address without a read', async () => {
    const searchParams = { dateFrom: '2025-01-01', dateTo: '2025-01-31', type: 'income' };

    expect(await loadDashboardPage({ locale: LOCALE, searchParams })).toEqual({
      ...SCREEN_PORTS,
      ...searchParams,
    });
    expect(findAllTransactions).not.toHaveBeenCalled();
  });

  it('opens the month of the latest transaction when the address has no range', async () => {
    findAllTransactions.mockResolvedValue(LATEST_TRANSACTION_PAGE);

    expect(await loadDashboardPage({ locale: LOCALE, searchParams: {} })).toEqual({
      ...SCREEN_PORTS,
      dateFrom: '2025-02-01',
      dateTo: '2025-02-28',
      type: undefined,
    });
  });

  it('opens the current month when the latest transaction cannot be read', async () => {
    findAllTransactions.mockRejectedValue(FAILED_REQUEST_ERROR);

    expect(await loadDashboardPage({ locale: LOCALE, searchParams: {} })).toMatchObject({
      dateFrom: '2026-06-01',
      dateTo: '2026-06-30',
    });
    expect(redirect).not.toHaveBeenCalled();
  });
});
