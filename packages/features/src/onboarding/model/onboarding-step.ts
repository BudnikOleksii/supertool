import type { ObjectValuesUnion } from '@supertool/core/src/primitives/utility-types/object-values-union';

export const ONBOARDING_STEP_SEARCH_PARAM = 'step';

export const ONBOARDING_STEP = {
  currency: 'currency',
  categories: 'categories',
} as const;

export type OnboardingStep = ObjectValuesUnion<typeof ONBOARDING_STEP>;

export const ONBOARDING_STEP_LIST = Object.values(ONBOARDING_STEP);

const checkIsOnboardingStep = (value: string): value is OnboardingStep =>
  ONBOARDING_STEP_LIST.some((step) => step === value);

interface ResolveOnboardingStepParams {
  requestedStep: string | string[] | undefined;
  defaultCurrency: string | null | undefined;
}

export const resolveOnboardingStep = ({
  requestedStep,
  defaultCurrency,
}: ResolveOnboardingStepParams): OnboardingStep => {
  const isStep = typeof requestedStep === 'string' && checkIsOnboardingStep(requestedStep);

  return isStep && defaultCurrency ? requestedStep : ONBOARDING_STEP.currency;
};
