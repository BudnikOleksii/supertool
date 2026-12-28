import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { UsersApi } from '@supertool/core/src/ports/backend-api';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { loadRecurringTransactionsPage } from './load-recurring-transactions-page';
import { LOCALE, PROFILE } from './test-support/page-loader-fixtures';

const { getServerPorts, redirect } = vi.hoisted(() => ({
  getServerPorts: vi.fn<() => Promise<ServerPorts>>(),
  redirect: vi.fn(),
}));

vi.mock('server-only', () => ({}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect }));

vi.mock('../composition/get-server-ports', () => ({ getServerPorts }));

const me = vi.fn<UsersApi['me']>();
const PORTS = createFakeServerPorts({ backendApi: { users: { me } } });

beforeEach(() => {
  getServerPorts.mockResolvedValue(PORTS);
  me.mockResolvedValue(PROFILE);
});

afterEach(() => {
  vi.resetAllMocks();
});

describe('loadRecurringTransactionsPage', () => {
  it('reads the address and nothing but the profile', async () => {
    const searchParams = { status: 'paused', page: '3' };

    expect(await loadRecurringTransactionsPage({ locale: LOCALE, searchParams })).toEqual({
      recurringTransactionsApi: PORTS.backendApi.recurringTransactions,
      params: { status: 'paused', page: 3 },
    });
    expect(redirect).not.toHaveBeenCalled();
  });

  it('opens the first page of every status without an address', async () => {
    expect(await loadRecurringTransactionsPage({ locale: LOCALE, searchParams: {} })).toMatchObject(
      { params: { status: undefined, page: 1 } },
    );
  });
});
