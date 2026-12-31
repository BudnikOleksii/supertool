import { ROUTES } from '@supertool/config/src/routes/routes';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { fetchProfile } from '@supertool/entities/src/session/api/fetch-profile';
import type { Profile } from '@supertool/entities/src/session/model/profile';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';

export interface RequireProfileParams extends Pick<ServerPorts, 'backendApi'> {
  locale: string;
}

export const requireProfile = async ({
  backendApi,
  locale,
}: RequireProfileParams): Promise<Profile> => {
  const profile = await fetchProfile(backendApi.users);

  return profile ?? redirect({ href: ROUTES.signIn, locale });
};
