import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ExecuteTransactionImportAction } from '@supertool/features/src/transactions-import/api/create-execute-transaction-import-action';
import type { PreviewTransactionImportAction } from '@supertool/features/src/transactions-import/api/create-preview-transaction-import-action';

import { CategoriesStep } from './CategoriesStep';

const { assignDefaultCategories, completeOnboarding, replace } = vi.hoisted(() => ({
  assignDefaultCategories: vi.fn(),
  completeOnboarding: vi.fn(),
  replace: vi.fn(),
}));

vi.mock('@supertool/entities/src/session/ui/SessionExpiredMessage', () => ({
  SessionExpiredMessage: () => 'session expired',
}));

vi.mock('../../../../../actions/assign-default-categories', () => ({ assignDefaultCategories }));
vi.mock('../../../../../actions/complete-onboarding', () => ({ completeOnboarding }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  useRouter: () => ({ replace }),
}));

vi.mock('next-intl', () => ({
  useTranslations: () => Object.assign((key: string) => key, { has: () => true }),
  useLocale: () => 'en',
}));

const previewImportAction = vi.fn<PreviewTransactionImportAction>();
const executeImportAction = vi.fn<ExecuteTransactionImportAction>();

const PREVIEW = {
  totalRows: 2,
  newRows: 2,
  duplicateRows: 0,
  topLevelCategoriesToCreateList: ['Food'],
  childCategoriesToCreateList: [],
  nearDuplicateClusterList: [],
};

const REPORT = {
  inserted: 2,
  skippedDuplicates: 0,
  topLevelCategoriesCreated: 1,
  childCategoriesCreated: 0,
  nearDuplicateClusterList: [],
};

const renderStep = (): void => {
  render(
    <CategoriesStep
      previewImportAction={previewImportAction}
      executeImportAction={executeImportAction}
    />,
  );
};

const selectValidFile = (): void => {
  fireEvent.change(screen.getByLabelText('dropzoneLabel'), {
    target: { files: [new File(['[]'], 'transactions.json')] },
  });
};

describe('CategoriesStep', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('assigns default categories and shows the created counts with a continue button', async () => {
    assignDefaultCategories.mockResolvedValue({
      status: 'success',
      result: { topLevelCreated: 18, childrenCreated: 39 },
    });
    renderStep();

    fireEvent.click(screen.getByRole('button', { name: 'useDefaultsButton' }));

    await screen.findByText('defaultsResultTitle');
    screen.getByText('defaultsResultTopLevel');
    screen.getByRole('button', { name: 'continueButton' });
  });

  it('completes onboarding and lands on the dashboard when continuing', async () => {
    assignDefaultCategories.mockResolvedValue({
      status: 'success',
      result: { topLevelCreated: 18, childrenCreated: 39 },
    });
    completeOnboarding.mockResolvedValue({ status: 'success' });
    renderStep();

    fireEvent.click(screen.getByRole('button', { name: 'useDefaultsButton' }));

    const continueButton = await screen.findByRole('button', { name: 'continueButton' });
    await waitFor(() => {
      expect(continueButton).toHaveProperty('disabled', false);
    });
    fireEvent.click(continueButton);

    await waitFor(() => {
      expect(completeOnboarding).toHaveBeenCalled();
    });
    expect(replace).toHaveBeenCalledWith('/dashboard');
  });

  it('skips the optional step straight to the dashboard', async () => {
    completeOnboarding.mockResolvedValue({ status: 'success' });
    renderStep();

    fireEvent.click(screen.getByRole('button', { name: 'skipButton' }));

    await waitFor(() => {
      expect(completeOnboarding).toHaveBeenCalled();
    });
    expect(replace).toHaveBeenCalledWith('/dashboard');
  });

  it('renders an error when assigning defaults fails', async () => {
    assignDefaultCategories.mockResolvedValue({ status: 'error', code: 'UNAUTHORIZED' });
    renderStep();

    fireEvent.click(screen.getByRole('button', { name: 'useDefaultsButton' }));

    await screen.findByText('session expired');
    expect(screen.queryByText('defaultsResultTitle')).toBeNull();
  });

  it('falls back to UNKNOWN when the defaults action rejects', async () => {
    assignDefaultCategories.mockRejectedValue(new Error('network'));
    renderStep();

    fireEvent.click(screen.getByRole('button', { name: 'useDefaultsButton' }));

    await screen.findByText('UNKNOWN');
  });

  it('runs the reused import flow to a compact result with a continue button', async () => {
    previewImportAction.mockResolvedValue({ status: 'success', preview: PREVIEW });
    executeImportAction.mockResolvedValue({ status: 'success', report: REPORT });
    renderStep();

    selectValidFile();
    fireEvent.click(screen.getByRole('button', { name: 'previewButton' }));

    fireEvent.click(await screen.findByRole('button', { name: 'executeButton' }));

    await screen.findByText('importResultTitle');
    screen.getByText('importResultInserted');
    screen.getByRole('button', { name: 'continueButton' });
  });
});

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
}

const noop = (): void => undefined;

const prepareDeferred = <T,>(): Deferred<T> => {
  let resolve: Deferred<T>['resolve'] = noop;
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise;
  });

  return { promise, resolve };
};

const DEFAULTS_RESULT = {
  status: 'success',
  result: { topLevelCreated: 18, childrenCreated: 39 },
} as const;

const checkIsDisabled = (name: string): boolean =>
  screen.getByRole('button', { name }).hasAttribute('disabled');

const startImport = async (): Promise<void> => {
  selectValidFile();
  fireEvent.click(screen.getByRole('button', { name: 'previewButton' }));
  fireEvent.click(await screen.findByRole('button', { name: 'executeButton' }));
  await screen.findByRole('button', { name: 'importing' });
};

describe('CategoriesStep: one action at a time', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('locks its own buttons while an import runs', async () => {
    const execution = prepareDeferred<Awaited<ReturnType<ExecuteTransactionImportAction>>>();
    previewImportAction.mockResolvedValue({ status: 'success', preview: PREVIEW });
    executeImportAction.mockReturnValue(execution.promise);
    renderStep();

    await startImport();
    expect(['useDefaultsButton', 'skipButton'].map(checkIsDisabled)).toEqual([true, true]);

    execution.resolve({ status: 'success', report: REPORT });
    await screen.findByText('importResultTitle');
    await waitFor(() => {
      expect(['useDefaultsButton', 'skipButton'].map(checkIsDisabled)).toEqual([false, false]);
    });
  });

  it('locks the import, which keeps its text, while the default categories are added', async () => {
    const assignment = prepareDeferred<typeof DEFAULTS_RESULT>();
    assignDefaultCategories.mockReturnValue(assignment.promise);
    renderStep();
    selectValidFile();

    fireEvent.click(screen.getByRole('button', { name: 'useDefaultsButton' }));
    expect(checkIsDisabled('previewButton')).toBe(true);
    expect(screen.queryByRole('button', { name: 'previewing' })).toBeNull();

    assignment.resolve(DEFAULTS_RESULT);
    await screen.findByText('defaultsResultTitle');
    await waitFor(() => {
      expect(checkIsDisabled('previewButton')).toBe(false);
    });
  });
});
