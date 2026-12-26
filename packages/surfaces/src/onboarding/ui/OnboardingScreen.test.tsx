import type { ComponentProps, ReactNode } from 'react';

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { use } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { AssignDefaultCategoriesAction } from '@supertool/features/src/onboarding/api/create-assign-default-categories-action';
import type { CompleteOnboardingAction } from '@supertool/features/src/onboarding/api/create-complete-onboarding-action';
import type { UpdateDefaultCurrencyAction } from '@supertool/features/src/onboarding/api/create-update-default-currency-action';
import type * as StepIndicatorModule from '@supertool/features/src/onboarding/ui/StepIndicator';
import type { ExecuteTransactionImportAction } from '@supertool/features/src/transactions-import/api/create-execute-transaction-import-action';
import type { PreviewTransactionImportAction } from '@supertool/features/src/transactions-import/api/create-preview-transaction-import-action';

import { OnboardingScreen } from './OnboardingScreen';

vi.mock('next-intl/server', () => ({ getTranslations: async () => (key: string) => key }));

// React waits for an async component only on the server: here `use` waits for the content of the real one.
vi.mock('@supertool/features/src/onboarding/ui/StepIndicator', async (importOriginal) => {
  const { StepIndicator: renderStepIndicator } = await importOriginal<typeof StepIndicatorModule>();
  const contentByStep = new Map<string, Promise<ReactNode>>();

  return {
    StepIndicator: (props: ComponentProps<typeof renderStepIndicator>) => {
      const content =
        contentByStep.get(props.currentStep) ?? Promise.resolve(renderStepIndicator(props));

      contentByStep.set(props.currentStep, content);

      return use(content);
    },
  };
});

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: (props: ComponentProps<'a'>) => <a {...props} />,
  useRouter: () => ({ replace: vi.fn() }),
}));

const MESSAGES = {
  onboardingSurface: {
    currencyTitle: 'Choose your currency',
    currencyDescription: 'The currency of every list.',
    categoriesTitle: 'Set up your categories',
    categoriesDescription: 'Start with a ready-made set.',
  },
  onboarding: {
    stepCurrency: 'Currency',
    stepCategories: 'Categories',
    currencyLabel: 'Currency',
    currencyPlaceholder: 'Select a currency',
    currencySearchLabel: 'Search currencies',
    currencyEmptyMessage: 'No currencies found',
    continueButton: 'Continue',
    useDefaultsButton: 'Use default categories',
    defaultsResultTitle: 'Default categories added',
    defaultsResultTopLevel: '{count} categories',
    defaultsResultChildren: '{count} subcategories',
    orDivider: 'or',
    importSectionLabel: 'Import transactions from a file',
    skipButton: 'Skip for now',
  },
  transactionsImport: {
    dropzoneLabel: 'Upload file',
    dropzoneDescription: 'Select a file',
    dropzoneInstruction: 'Drop your file here',
    dropzoneBrowse: 'Browse files',
    dropzoneHint: 'Up to {maxSize}',
    replaceFile: 'Replace file',
    clearFile: 'Remove file',
    previewButton: 'Preview import',
    previewing: 'Analyzing file',
    errors: { UNKNOWN: 'The file cannot be read.' },
  },
};

const updateCurrency = vi.fn<UpdateDefaultCurrencyAction>();
const assignDefaults = vi.fn<AssignDefaultCategoriesAction>();
const completeOnboarding = vi.fn<CompleteOnboardingAction>();
const previewImport = vi.fn<PreviewTransactionImportAction>();
const executeImport = vi.fn<ExecuteTransactionImportAction>();

const renderScreen = async (
  props: Pick<ComponentProps<typeof OnboardingScreen>, 'currentStep' | 'defaultCurrency'>,
): Promise<void> => {
  await act(async () => {
    render(
      <NextIntlClientProvider locale="en" messages={MESSAGES}>
        <OnboardingScreen
          {...props}
          updateCurrencyAction={updateCurrency}
          assignDefaultsAction={assignDefaults}
          completeOnboardingAction={completeOnboarding}
          previewImportAction={previewImport}
          executeImportAction={executeImport}
        />
      </NextIntlClientProvider>,
    );
  });
};

afterEach(() => {
  vi.resetAllMocks();
});

describe('OnboardingScreen: the currency step', () => {
  it('shows the saved currency under the title of the step', async () => {
    await renderScreen({ currentStep: 'currency', defaultCurrency: 'EUR' });

    screen.getByRole('heading', { name: 'Choose your currency' });
    screen.getByText('The currency of every list.');
    screen.getByRole('combobox', { name: 'EUR' });
    expect(document.querySelector('[aria-current="step"]')?.textContent).toBe('stepCurrency');
    expect(screen.queryByRole('button', { name: 'Use default categories' })).toBeNull();
  });

  it('shows no currency when none is saved', async () => {
    await renderScreen({ currentStep: 'currency', defaultCurrency: null });

    screen.getByRole('combobox', { name: 'Select a currency' });
  });

  it('saves the currency with the action of its host', async () => {
    updateCurrency.mockResolvedValue({ status: 'success' });
    await renderScreen({ currentStep: 'currency', defaultCurrency: 'EUR' });

    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

    await waitFor(() => {
      expect(updateCurrency).toHaveBeenCalledOnce();
    });
    expect(completeOnboarding).not.toHaveBeenCalled();
  });
});

describe('OnboardingScreen: the categories step', () => {
  it('shows the default categories and the import under the title of the step', async () => {
    await renderScreen({ currentStep: 'categories', defaultCurrency: 'EUR' });

    screen.getByRole('heading', { name: 'Set up your categories' });
    screen.getByText('Start with a ready-made set.');
    expect(document.querySelector('[aria-current="step"]')?.textContent).toBe('stepCategories');
    screen.getByRole('button', { name: 'Use default categories' });
    screen.getByLabelText('Upload file');
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('adds the default categories, then finishes, with the actions of its host', async () => {
    assignDefaults.mockResolvedValue({
      status: 'success',
      result: { topLevelCreated: 18, childrenCreated: 39 },
    });
    completeOnboarding.mockResolvedValue({ status: 'success' });
    await renderScreen({ currentStep: 'categories', defaultCurrency: 'EUR' });

    fireEvent.click(screen.getByRole('button', { name: 'Use default categories' }));
    await screen.findByText('Default categories added');
    expect(completeOnboarding).not.toHaveBeenCalled();

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Continue' })).toHaveProperty('disabled', false);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => {
      expect(completeOnboarding).toHaveBeenCalledOnce();
    });
    expect(assignDefaults).toHaveBeenCalledOnce();
  });

  it('checks a file with the preview of its host', async () => {
    previewImport.mockResolvedValue({ status: 'error', code: 'UNKNOWN' });
    await renderScreen({ currentStep: 'categories', defaultCurrency: 'EUR' });

    fireEvent.change(screen.getByLabelText('Upload file'), {
      target: { files: [new File(['[]'], 'transactions.json')] },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Preview import' }));

    await screen.findByText('The file cannot be read.');
    expect(previewImport).toHaveBeenCalledOnce();
    expect(executeImport).not.toHaveBeenCalled();
  });
});
