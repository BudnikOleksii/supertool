import { describe, expect, it } from 'vitest';

import { resolveOnboardingStep } from './onboarding-step';

describe('resolveOnboardingStep', () => {
  it.each([
    ['no step is asked for', { requestedStep: undefined, defaultCurrency: 'UAH' }],
    ['the currency is asked for again', { requestedStep: 'currency', defaultCurrency: 'UAH' }],
    ['no currency is saved yet', { requestedStep: 'categories', defaultCurrency: null }],
    ['the step is unknown', { requestedStep: 'done', defaultCurrency: 'UAH' }],
    [
      'the step is given twice',
      { requestedStep: ['categories', 'categories'], defaultCurrency: 'UAH' },
    ],
  ])('opens the currency step when %s', (_name, params) => {
    expect(resolveOnboardingStep(params)).toBe('currency');
  });

  it('opens the categories step when a currency is saved', () => {
    expect(resolveOnboardingStep({ requestedStep: 'categories', defaultCurrency: 'UAH' })).toBe(
      'categories',
    );
  });
});
