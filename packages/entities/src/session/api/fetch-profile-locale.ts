import 'server-only';
import type { UsersApi } from '@supertool/core/src/ports/backend-api';

import { fetchProfile } from './fetch-profile';

export const fetchProfileLocale = async (usersApi: UsersApi): Promise<string | null> => {
  const profile = await fetchProfile(usersApi);

  return profile?.locale ?? null;
};
