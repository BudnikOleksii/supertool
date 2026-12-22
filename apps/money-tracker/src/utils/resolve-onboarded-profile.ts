import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { fetchProfile } from '@supertool/entities/src/session/api/fetch-profile';
import type { Profile } from '@supertool/entities/src/session/model/profile';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';

export const resolveOnboardedProfile = async (locale: string): Promise<Profile> => {
  const { backendApi } = await getServerPorts();
  const profile = await fetchProfile(backendApi.users);

  if (!profile) {
    return redirect({ href: ROUTES.signIn, locale });
  }

  if (!profile.onboardingCompleted) {
    return redirect({ href: ROUTES.onboarding, locale });
  }

  return profile;
};
