import type { FC } from 'react';

import { getTranslations } from 'next-intl/server';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { cn } from '@supertool/ui/src/lib/utils';
import { Typography } from '@supertool/ui/src/typography/Typography';

import type { OnboardingStep } from '../model/onboarding-step';

import { ONBOARDING_STEP, ONBOARDING_STEP_LIST } from '../model/onboarding-step';
import styles from './StepIndicator.module.scss';

interface Props {
  currentStep: OnboardingStep;
}

const STEP_LABEL_KEY: Record<OnboardingStep, string> = {
  [ONBOARDING_STEP.currency]: 'stepCurrency',
  [ONBOARDING_STEP.categories]: 'stepCategories',
};

export const StepIndicator: FC<Props> = async ({ currentStep }) => {
  const translate = await getTranslations(I18N_NAMESPACE.onboardingPage);
  const currentIndex = ONBOARDING_STEP_LIST.indexOf(currentStep);

  return (
    <ol className={styles.container}>
      {ONBOARDING_STEP_LIST.map((step, index) => {
        const isActive = step === currentStep;
        const isCompleted = index < currentIndex;

        return (
          <li
            key={step}
            className={cn(styles.step, isActive && styles.active, isCompleted && styles.completed)}
            aria-current={isActive ? 'step' : undefined}
          >
            <span className={styles.dot} aria-hidden />
            <Typography variant="body-s" className={styles.label}>
              {translate(STEP_LABEL_KEY[step])}
            </Typography>
          </li>
        );
      })}
    </ol>
  );
};
