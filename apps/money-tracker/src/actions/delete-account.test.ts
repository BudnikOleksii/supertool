import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { BackendApi } from '@supertool/core/src/ports/backend-api';
import type { ServerSession } from '@supertool/core/src/ports/server-session';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { deleteAccount } from './delete-account';

const { redirect, getLocale } = vi.hoisted(() => ({
  redirect: vi.fn(),
  getLocale: vi.fn(),
}));

vi.mock('next-intl/server', () => ({
  getLocale,
}));

vi.mock('@supertool/app-shell/src/composition/create-server-ports', () => ({
  createServerPorts: async () => PORTS,
}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  redirect,
}));

const deleteMe = vi.fn<BackendApi['users']['deleteMe']>();
const clearSessionCookies = vi.fn<ServerSession['clearSessionCookies']>();
const PORTS = createFakeServerPorts({
  backendApi: { users: { deleteMe } },
  session: { clearSessionCookies },
});

describe('deleteAccount', () => {
  const callOrderList: string[] = [];

  beforeEach(() => {
    callOrderList.length = 0;
    clearSessionCookies.mockImplementation(async () => {
      callOrderList.push('clearSessionCookies');
    });
    redirect.mockImplementation(() => {
      callOrderList.push('redirect');
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('deletes the account, then clears the session cookies, then redirects to sign-in', async () => {
    deleteMe.mockImplementation(async () => {
      callOrderList.push('deleteMe');
    });
    getLocale.mockResolvedValue('en');

    await deleteAccount();

    expect(callOrderList).toEqual(['deleteMe', 'clearSessionCookies', 'redirect']);
    expect(redirect).toHaveBeenCalledWith({ href: '/sign-in', locale: 'en' });
  });

  it('returns an error ActionState and keeps the session when the API fails', async () => {
    deleteMe.mockRejectedValue(
      new AppError({ code: ErrorCode.Unauthorized, message: 'Session expired' }),
    );

    const actual = await deleteAccount();

    expect(actual).toEqual({ status: 'error', code: 'UNAUTHORIZED', message: 'Session expired' });
    expect(callOrderList).toEqual([]);
  });
});
