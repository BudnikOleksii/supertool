import 'server-only';
import { fetchProfile } from '@supertool/entities/src/session/api/fetch-profile';
import type { Profile } from '@supertool/entities/src/session/model/profile';

import { getServerPorts } from '../composition/get-server-ports';

export interface RootLayoutData {
  profile: Profile | null;
}

export const loadRootLayout = async (): Promise<RootLayoutData> => {
  const { backendApi } = await getServerPorts();
  const profile = await fetchProfile(backendApi.users);

  return { profile };
};
