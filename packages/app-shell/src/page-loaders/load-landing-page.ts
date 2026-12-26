import 'server-only';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { fetchProfile } from '@supertool/entities/src/session/api/fetch-profile';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';

import { getServerPorts } from '../composition/get-server-ports';

interface LoadLandingPageParams {
  locale: string;
}

export const loadLandingPage = async ({ locale }: LoadLandingPageParams): Promise<void> => {
  const { backendApi } = await getServerPorts();
  const profile = await fetchProfile(backendApi.users);

  if (profile !== null) {
    redirect({ href: ROUTES.dashboard, locale });
  }
};
