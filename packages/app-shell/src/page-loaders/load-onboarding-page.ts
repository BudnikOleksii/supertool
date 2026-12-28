import 'server-only';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { fetchProfile } from '@supertool/entities/src/session/api/fetch-profile';
import type { Profile } from '@supertool/entities/src/session/model/profile';
import type { OnboardingStep } from '@supertool/features/src/onboarding/model/onboarding-step';
import {
  ONBOARDING_STEP_SEARCH_PARAM,
  resolveOnboardingStep,
} from '@supertool/features/src/onboarding/model/onboarding-step';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';

import type { PageSearchParams } from './page-search-params';

import { getServerPorts } from '../composition/get-server-ports';

interface LoadOnboardingPageParams {
  locale: string;
  searchParams: PageSearchParams;
}

export interface OnboardingPageData {
  currentStep: OnboardingStep;
  defaultCurrency: Profile['defaultCurrency'];
}

export const loadOnboardingPage = async ({
  locale,
  searchParams,
}: LoadOnboardingPageParams): Promise<OnboardingPageData> => {
  const { backendApi } = await getServerPorts();
  const profile = await fetchProfile(backendApi.users);

  if (!profile) {
    return redirect({ href: ROUTES.signIn, locale });
  }

  if (profile.onboardingCompleted) {
    return redirect({ href: ROUTES.dashboard, locale });
  }

  const { defaultCurrency } = profile;
  const currentStep = resolveOnboardingStep({
    requestedStep: searchParams[ONBOARDING_STEP_SEARCH_PARAM],
    defaultCurrency,
  });

  return { currentStep, defaultCurrency };
};
