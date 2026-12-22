'use server';

import { fetchProfileLocale } from '@supertool/entities/src/session/api/fetch-profile-locale';

import { createServerPorts } from '../composition/create-server-ports';

export const fetchSignedInLocale = async (): Promise<string | null> => {
  const { backendApi } = await createServerPorts();

  return fetchProfileLocale(backendApi.users);
};
