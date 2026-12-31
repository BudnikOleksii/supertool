import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { UsersApi } from '@supertool/core/src/ports/backend-api';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { loadDiaryPage } from './load-diary-page';
import { openDiary } from './open-diary';
import {
  LOCALE,
  NEW_USER_PROFILE,
  REDIRECT_SIGNAL,
  SIGNED_OUT_ERROR,
} from './test-support/page-loader-fixtures';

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
  redirect.mockImplementation(() => {
    throw REDIRECT_SIGNAL;
  });
});

afterEach(() => {
  vi.resetAllMocks();
});

describe('loadDiaryPage', () => {
  it('opens the sign-in when the session has ended', async () => {
    me.mockRejectedValue(SIGNED_OUT_ERROR);

    await expect(loadDiaryPage({ locale: LOCALE, searchParams: {} })).rejects.toBe(REDIRECT_SIGNAL);
    expect(redirect).toHaveBeenCalledExactlyOnceWith({ href: '/sign-in', locale: LOCALE });
  });

  it('stays on the diary for a user who has not finished the onboarding', async () => {
    me.mockResolvedValue(NEW_USER_PROFILE);

    expect(await loadDiaryPage({ locale: LOCALE, searchParams: { date: '2026-12-30' } })).toEqual({
      foodDiaryApi: PORTS.backendApi.foodDiary,
      dishesApi: PORTS.backendApi.dishes,
      date: '2026-12-30',
    });
    expect(redirect).not.toHaveBeenCalled();
  });
});

describe('openDiary', () => {
  it('leads from the start address to the diary in the same language', () => {
    expect(() => openDiary({ locale: LOCALE })).toThrow(REDIRECT_SIGNAL);
    expect(redirect).toHaveBeenCalledExactlyOnceWith({ href: '/diary', locale: LOCALE });
  });
});
