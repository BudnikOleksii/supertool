import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { UsersApi } from '@supertool/core/src/ports/backend-api';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { loadOnboardingPage } from './load-onboarding-page';
import {
  FAILED_REQUEST_ERROR,
  LOCALE,
  NEW_USER_PROFILE,
  PROFILE,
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
const PORTS = createFakeServerPorts({
  backendApi: { users: { me } },
});

beforeEach(() => {
  getServerPorts.mockResolvedValue(PORTS);
  redirect.mockImplementation(() => {
    throw REDIRECT_SIGNAL;
  });
});

afterEach(() => {
  vi.resetAllMocks();
});

describe('loadOnboardingPage', () => {
  it.each([
    ['nobody is signed in', SIGNED_OUT_ERROR],
    ['the profile cannot be read', FAILED_REQUEST_ERROR],
  ])('opens the sign-in when %s', async (_name, error) => {
    me.mockRejectedValue(error);

    await expect(loadOnboardingPage({ locale: LOCALE, searchParams: {} })).rejects.toBe(
      REDIRECT_SIGNAL,
    );
    expect(redirect).toHaveBeenCalledExactlyOnceWith({ href: '/sign-in', locale: LOCALE });
  });

  it('sends a user who has finished the onboarding to the dashboard', async () => {
    me.mockResolvedValue(PROFILE);

    await expect(loadOnboardingPage({ locale: LOCALE, searchParams: {} })).rejects.toBe(
      REDIRECT_SIGNAL,
    );
    expect(redirect).toHaveBeenCalledExactlyOnceWith({ href: '/dashboard', locale: LOCALE });
  });

  it('opens the step of the address once the user has a currency', async () => {
    me.mockResolvedValue({ ...NEW_USER_PROFILE, defaultCurrency: 'UAH' });

    expect(
      await loadOnboardingPage({ locale: LOCALE, searchParams: { step: 'categories' } }),
    ).toEqual({ currentStep: 'categories', defaultCurrency: 'UAH' });
  });

  it('opens the currency step as long as the user has no currency', async () => {
    me.mockResolvedValue(NEW_USER_PROFILE);

    expect(
      await loadOnboardingPage({ locale: LOCALE, searchParams: { step: 'categories' } }),
    ).toEqual({ currentStep: 'currency', defaultCurrency: null });
  });
});
