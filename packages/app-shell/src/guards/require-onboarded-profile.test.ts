import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { UsersApi } from '@supertool/core/src/ports/backend-api';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { requireOnboardedProfile } from './require-onboarded-profile';

const { redirect, redirectSignal } = vi.hoisted(() => {
  const signal = new Error('NEXT_REDIRECT');

  return {
    redirectSignal: signal,
    redirect: vi.fn(() => {
      throw signal;
    }),
  };
});

vi.mock('server-only', () => ({}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect }));

const LOCALE = 'uk';

const me = vi.fn<UsersApi['me']>();
const { backendApi } = createFakeServerPorts({ backendApi: { users: { me } } });

const buildProfile = (onboardingCompleted: boolean): Awaited<ReturnType<UsersApi['me']>> => ({
  id: 'user-id',
  email: 'a@b.com',
  name: 'Ann',
  role: 'user',
  locale: 'en',
  defaultCurrency: 'UAH',
  onboardingCompleted,
});

describe('requireOnboardedProfile', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('redirects an unauthenticated visitor to sign-in', async () => {
    me.mockRejectedValue(new AppError({ code: ErrorCode.Unauthorized, message: 'No session' }));

    await expect(requireOnboardedProfile({ backendApi, locale: LOCALE })).rejects.toBe(
      redirectSignal,
    );
    expect(redirect).toHaveBeenCalledExactlyOnceWith({ href: '/sign-in', locale: LOCALE });
  });

  it('redirects a non-onboarded profile to onboarding', async () => {
    me.mockResolvedValue(buildProfile(false));

    await expect(requireOnboardedProfile({ backendApi, locale: LOCALE })).rejects.toBe(
      redirectSignal,
    );
    expect(redirect).toHaveBeenCalledExactlyOnceWith({ href: '/onboarding', locale: LOCALE });
  });

  it('returns the profile for an onboarded user without redirecting', async () => {
    const profile = buildProfile(true);
    me.mockResolvedValue(profile);

    await expect(requireOnboardedProfile({ backendApi, locale: LOCALE })).resolves.toEqual(profile);
    expect(redirect).not.toHaveBeenCalled();
  });
});
