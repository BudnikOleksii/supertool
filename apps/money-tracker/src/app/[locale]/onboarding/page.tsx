import type { FC } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
import { preparePageMetadata } from '@supertool/app-shell/src/document/prepare-page-metadata';
import {
  assignDefaultCategories,
  completeOnboarding,
  updateDefaultCurrency,
} from '@supertool/app-shell/src/server-actions/onboarding';
import {
  executeTransactionImport,
  previewTransactionImport,
} from '@supertool/app-shell/src/server-actions/transactions-import';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { fetchProfile } from '@supertool/entities/src/session/api/fetch-profile';
import {
  ONBOARDING_STEP_SEARCH_PARAM,
  resolveOnboardingStep,
} from '@supertool/features/src/onboarding/model/onboarding-step';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';
import { OnboardingScreen } from '@supertool/surfaces/src/onboarding/ui/OnboardingScreen';

interface Props {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export const generateMetadata = preparePageMetadata(
  `${I18N_NAMESPACE.onboardingSurface}.pageTitle`,
);

const OnboardingPage: FC<Props> = async (props) => {
  const [{ locale }, searchParams, { backendApi }] = await Promise.all([
    props.params,
    props.searchParams,
    getServerPorts(),
  ]);

  setRequestLocale(locale);

  const profile = await fetchProfile(backendApi.users);

  if (!profile) {
    return redirect({ href: ROUTES.signIn, locale });
  }

  if (profile.onboardingCompleted) {
    return redirect({ href: ROUTES.dashboard, locale });
  }

  const currentStep = resolveOnboardingStep({
    requestedStep: searchParams[ONBOARDING_STEP_SEARCH_PARAM],
    defaultCurrency: profile.defaultCurrency,
  });

  return (
    <OnboardingScreen
      currentStep={currentStep}
      defaultCurrency={profile.defaultCurrency}
      updateCurrencyAction={updateDefaultCurrency}
      assignDefaultsAction={assignDefaultCategories}
      completeOnboardingAction={completeOnboarding}
      previewImportAction={previewTransactionImport}
      executeImportAction={executeTransactionImport}
    />
  );
};

export default OnboardingPage;
