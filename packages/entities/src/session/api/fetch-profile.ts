import 'server-only';
import { cache } from 'react';

import { AppError } from '@supertool/core/src/app-error/app-error';
import type { UsersApi } from '@supertool/core/src/ports/backend-api';

import type { Profile } from '../model/profile';

export const fetchProfile = cache(async (usersApi: UsersApi): Promise<Profile | null> => {
  try {
    return await usersApi.me();
  } catch (error) {
    if (error instanceof AppError) {
      return null;
    }

    throw error;
  }
});
