import type { FC } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { preparePageMetadata } from '@supertool/app-shell/src/document/prepare-page-metadata';
import { loadOnboardingPage } from '@supertool/app-shell/src/page-loaders/load-onboarding-page';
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
import { OnboardingScreen } from '@supertool/surfaces/src/onboarding/ui/OnboardingScreen';

interface Props {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export const generateMetadata = preparePageMetadata(
  `${I18N_NAMESPACE.onboardingSurface}.pageTitle`,
);

const OnboardingPage: FC<Props> = async (props) => {
  const [{ locale }, searchParams] = await Promise.all([props.params, props.searchParams]);

  setRequestLocale(locale);

  const { currentStep, defaultCurrency } = await loadOnboardingPage({ locale, searchParams });

  return (
    <OnboardingScreen
      currentStep={currentStep}
      defaultCurrency={defaultCurrency}
      updateCurrencyAction={updateDefaultCurrency}
      assignDefaultsAction={assignDefaultCategories}
      completeOnboardingAction={completeOnboarding}
      previewImportAction={previewTransactionImport}
      executeImportAction={executeTransactionImport}
    />
  );
};

export default OnboardingPage;
