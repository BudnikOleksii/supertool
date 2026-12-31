import { ROUTES } from '@supertool/config/src/routes/routes';
import type { Profile } from '@supertool/entities/src/session/model/profile';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';

import type { RequireProfileParams } from './require-profile';

import { requireProfile } from './require-profile';

export const requireOnboardedProfile = async ({
  backendApi,
  locale,
}: RequireProfileParams): Promise<Profile> => {
  const profile = await requireProfile({ backendApi, locale });

  if (!profile.onboardingCompleted) {
    return redirect({ href: ROUTES.onboarding, locale });
  }

  return profile;
};
