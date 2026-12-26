import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { UserResponseDto } from '@supertool/core/src/api-contract/types.gen';
import type { AssignDefaultCategoriesAction } from '@supertool/features/src/onboarding/api/create-assign-default-categories-action';
import type { CompleteOnboardingAction } from '@supertool/features/src/onboarding/api/create-complete-onboarding-action';
import type { UpdateDefaultCurrencyAction } from '@supertool/features/src/onboarding/api/create-update-default-currency-action';
import type { OnboardingStep } from '@supertool/features/src/onboarding/model/onboarding-step';
import { ONBOARDING_STEP } from '@supertool/features/src/onboarding/model/onboarding-step';
import { CurrencyStep } from '@supertool/features/src/onboarding/ui/CurrencyStep';
import { StepIndicator } from '@supertool/features/src/onboarding/ui/StepIndicator';
import type { ExecuteTransactionImportAction } from '@supertool/features/src/transactions-import/api/create-execute-transaction-import-action';
import type { PreviewTransactionImportAction } from '@supertool/features/src/transactions-import/api/create-preview-transaction-import-action';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@supertool/ui/src/card/Card';

import { CategoriesStepWithImport } from './onboarding-screen/CategoriesStepWithImport';
import styles from './OnboardingScreen.module.scss';

interface Props {
  currentStep: OnboardingStep;
  defaultCurrency: UserResponseDto['defaultCurrency'];
  updateCurrencyAction: UpdateDefaultCurrencyAction;
  assignDefaultsAction: AssignDefaultCategoriesAction;
  completeOnboardingAction: CompleteOnboardingAction;
  previewImportAction: PreviewTransactionImportAction;
  executeImportAction: ExecuteTransactionImportAction;
}

const STEP_TITLE_KEY: Record<OnboardingStep, string> = {
  [ONBOARDING_STEP.currency]: 'currencyTitle',
  [ONBOARDING_STEP.categories]: 'categoriesTitle',
};

const STEP_DESCRIPTION_KEY: Record<OnboardingStep, string> = {
  [ONBOARDING_STEP.currency]: 'currencyDescription',
  [ONBOARDING_STEP.categories]: 'categoriesDescription',
};

export const OnboardingScreen: FC<Props> = ({
  currentStep,
  defaultCurrency,
  updateCurrencyAction,
  assignDefaultsAction,
  completeOnboardingAction,
  previewImportAction,
  executeImportAction,
}) => {
  const translate = useTranslations(I18N_NAMESPACE.onboardingSurface);

  return (
    <div className={styles.container}>
      <Card className={styles.card}>
        <CardHeader className={styles.header}>
          <StepIndicator currentStep={currentStep} />
          <CardTitle tag="h1">{translate(STEP_TITLE_KEY[currentStep])}</CardTitle>
          <CardDescription>{translate(STEP_DESCRIPTION_KEY[currentStep])}</CardDescription>
        </CardHeader>
        <CardContent className={styles.content}>
          {currentStep === ONBOARDING_STEP.currency ? (
            <CurrencyStep
              updateCurrencyAction={updateCurrencyAction}
              defaultCurrency={defaultCurrency ?? undefined}
            />
          ) : (
            <CategoriesStepWithImport
              assignDefaultsAction={assignDefaultsAction}
              completeAction={completeOnboardingAction}
              previewImportAction={previewImportAction}
              executeImportAction={executeImportAction}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
};
