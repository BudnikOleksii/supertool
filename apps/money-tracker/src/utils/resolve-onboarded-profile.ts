import { ROUTES } from '@supertool/config/src/routes/routes';
import type { UserResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';

import { fetchProfile } from '../actions/fetch-profile';

export const resolveOnboardedProfile = async (locale: string): Promise<UserResponseDto> => {
  const profile = await fetchProfile();

  if (!profile) {
    return redirect({ href: ROUTES.signIn, locale });
  }

  if (!profile.onboardingCompleted) {
    return redirect({ href: ROUTES.onboarding, locale });
  }

  return profile;
};
