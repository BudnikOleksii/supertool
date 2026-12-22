import { describe, expect, it, vi } from 'vitest';

import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import type { Profile } from '../model/profile';

import { fetchProfile } from './fetch-profile';
import { fetchProfileLocale } from './fetch-profile-locale';

vi.mock('server-only', () => ({}));

const PROFILE: Profile = {
  id: 'user-1',
  email: 'ada@example.com',
  name: 'Ada',
  firstName: 'Ada',
  lastName: null,
  role: 'user',
  locale: 'uk',
  defaultCurrency: 'UAH',
  onboardingCompleted: true,
};

const createUsersApi = (me: () => Promise<Profile>) =>
  createFakeBackendApi({ users: { me } }).users;

const rejectWith = (error: Error) => async (): Promise<never> => {
  throw error;
};

describe('fetchProfile', () => {
  it('returns the profile and its locale', async () => {
    const usersApi = createUsersApi(async () => PROFILE);

    expect(await fetchProfile(usersApi)).toBe(PROFILE);
    expect(await fetchProfileLocale(usersApi)).toBe('uk');
  });

  it.each([ErrorCode.Unauthorized, UNKNOWN_ERROR_CODE] as const)(
    'returns null when the read fails with %s',
    async (code) => {
      const usersApi = createUsersApi(rejectWith(new AppError({ code, message: 'failed' })));

      expect(await fetchProfile(usersApi)).toBeNull();
      expect(await fetchProfileLocale(usersApi)).toBeNull();
    },
  );

  it('lets an error through that is not an AppError', async () => {
    const error = new TypeError('bug');
    const usersApi = createUsersApi(rejectWith(error));

    await expect(fetchProfile(usersApi)).rejects.toBe(error);
  });
});
