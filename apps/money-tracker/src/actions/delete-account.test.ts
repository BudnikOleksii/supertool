import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ServerSession } from '@supertool/core/src/ports/server-session';

import { deleteAccount } from './delete-account';

const { usersDeleteMe, redirect, getLocale, clearSessionCookies } = vi.hoisted(() => ({
  usersDeleteMe: vi.fn(),
  redirect: vi.fn(),
  getLocale: vi.fn(),
  clearSessionCookies: vi.fn<ServerSession['clearSessionCookies']>(),
}));

vi.mock('next/headers', () => ({
  cookies: () => Promise.resolve({ toString: () => 'better-auth.session_token=abc' }),
}));

vi.mock('next-intl/server', () => ({
  getLocale,
}));

vi.mock('@supertool/app-shell/src/composition/create-server-ports', () => ({
  createServerPorts: () => Promise.resolve({ session: { clearSessionCookies } }),
}));

vi.mock('@supertool/next-shared/src/client/create-server-api-client', () => ({
  createServerApiClient: () => ({}),
}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  redirect,
}));

vi.mock('@supertool/shared/generated/sdk.gen', () => ({
  UsersApiService: { usersDeleteMe },
}));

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
    usersDeleteMe.mockImplementation(async () => {
      callOrderList.push('usersDeleteMe');

      return { data: undefined, error: undefined };
    });
    getLocale.mockResolvedValue('en');

    await deleteAccount();

    expect(callOrderList).toEqual(['usersDeleteMe', 'clearSessionCookies', 'redirect']);
    expect(redirect).toHaveBeenCalledWith({ href: '/sign-in', locale: 'en' });
  });

  it('returns an error ActionState and keeps the session when the API fails', async () => {
    usersDeleteMe.mockResolvedValue({
      data: undefined,
      error: { code: 'UNAUTHORIZED', message: 'Session expired' },
    });

    const actual = await deleteAccount();

    expect(actual).toEqual({ status: 'error', code: 'UNAUTHORIZED', message: 'Session expired' });
    expect(callOrderList).toEqual([]);
  });
});
