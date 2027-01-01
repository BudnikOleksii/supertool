import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DISH_SEARCH_MAX_LENGTH } from '@supertool/config/src/api-limits/dish';
import type { UsersApi } from '@supertool/core/src/ports/backend-api';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { loadDishesPage } from './load-dishes-page';
import {
  FAILED_REQUEST_ERROR,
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
const LONGEST_SEARCH = 'x'.repeat(DISH_SEARCH_MAX_LENGTH);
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

describe('loadDishesPage', () => {
  it('reads the place from the address, also before the onboarding of Money Tracker', async () => {
    me.mockResolvedValue(NEW_USER_PROFILE);

    expect(
      await loadDishesPage({ locale: LOCALE, searchParams: { search: 'борщ', page: '2' } }),
    ).toEqual({ dishesApi: PORTS.backendApi.dishes, place: { search: 'борщ', page: 2 } });
    expect(redirect).not.toHaveBeenCalled();
  });

  it('cuts a search that the API would refuse', async () => {
    me.mockResolvedValue(NEW_USER_PROFILE);

    const { place } = await loadDishesPage({
      locale: LOCALE,
      searchParams: { search: `${LONGEST_SEARCH}x` },
    });

    expect(place.search).toBe(LONGEST_SEARCH);
  });

  it.each([
    ['the session has ended', SIGNED_OUT_ERROR],
    ['the profile cannot be read', FAILED_REQUEST_ERROR],
  ])('opens the sign-in when %s', async (_name, error) => {
    me.mockRejectedValue(error);

    await expect(loadDishesPage({ locale: LOCALE, searchParams: {} })).rejects.toBe(
      REDIRECT_SIGNAL,
    );
    expect(redirect).toHaveBeenCalledExactlyOnceWith({ href: '/sign-in', locale: LOCALE });
  });
});
