import type { FC } from 'react';

import { getTranslations, setRequestLocale } from 'next-intl/server';

import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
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
import type { OnboardingStep } from '@supertool/features/src/onboarding/model/onboarding-step';
import {
  checkIsOnboardingStep,
  ONBOARDING_STEP,
  ONBOARDING_STEP_SEARCH_PARAM,
} from '@supertool/features/src/onboarding/model/onboarding-step';
import { CurrencyStep } from '@supertool/features/src/onboarding/ui/CurrencyStep';
import { StepIndicator } from '@supertool/features/src/onboarding/ui/StepIndicator';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@supertool/ui/src/card/Card';

import { CategoriesStepWithImport } from './CategoriesStepWithImport';
import styles from './page.module.scss';

interface Props {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const resolveStep = (
  value: string | string[] | undefined,
  defaultCurrency: string | null | undefined,
): OnboardingStep => {
  const requestedStep =
    typeof value === 'string' && checkIsOnboardingStep(value) ? value : ONBOARDING_STEP.currency;

  if (requestedStep === ONBOARDING_STEP.categories && !defaultCurrency) {
    return ONBOARDING_STEP.currency;
  }

  return requestedStep;
};

const STEP_TITLE_KEY: Record<OnboardingStep, string> = {
  [ONBOARDING_STEP.currency]: 'currencyTitle',
  [ONBOARDING_STEP.categories]: 'categoriesTitle',
};

const STEP_DESCRIPTION_KEY: Record<OnboardingStep, string> = {
  [ONBOARDING_STEP.currency]: 'currencyDescription',
  [ONBOARDING_STEP.categories]: 'categoriesDescription',
};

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

  const currentStep = resolveStep(
    searchParams[ONBOARDING_STEP_SEARCH_PARAM],
    profile.defaultCurrency,
  );

  const translate = await getTranslations(I18N_NAMESPACE.onboardingPage);

  return (
    <div className={styles.container}>
      <Card className={styles.card}>
        <CardHeader className={styles.header}>
          <StepIndicator currentStep={currentStep} />
          <CardTitle>{translate(STEP_TITLE_KEY[currentStep])}</CardTitle>
          <CardDescription>{translate(STEP_DESCRIPTION_KEY[currentStep])}</CardDescription>
        </CardHeader>
        <CardContent className={styles.content}>
          {currentStep === ONBOARDING_STEP.currency ? (
            <CurrencyStep
              updateCurrencyAction={updateDefaultCurrency}
              defaultCurrency={profile.defaultCurrency ?? undefined}
            />
          ) : (
            <CategoriesStepWithImport
              assignDefaultsAction={assignDefaultCategories}
              completeAction={completeOnboarding}
              previewImportAction={previewTransactionImport}
              executeImportAction={executeTransactionImport}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default OnboardingPage;
