import { ROUTES } from '@supertool/config/src/routes/routes';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { fetchProfile } from '@supertool/entities/src/session/api/fetch-profile';
import type { Profile } from '@supertool/entities/src/session/model/profile';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';

interface RequireOnboardedProfileParams extends Pick<ServerPorts, 'backendApi'> {
  locale: string;
}

export const requireOnboardedProfile = async ({
  backendApi,
  locale,
}: RequireOnboardedProfileParams): Promise<Profile> => {
  const profile = await fetchProfile(backendApi.users);

  if (!profile) {
    return redirect({ href: ROUTES.signIn, locale });
  }

  if (!profile.onboardingCompleted) {
    return redirect({ href: ROUTES.onboarding, locale });
  }

  return profile;
};
