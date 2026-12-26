import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ExecuteTransactionImportAction } from '@supertool/features/src/transactions-import/api/create-execute-transaction-import-action';
import type { PreviewTransactionImportAction } from '@supertool/features/src/transactions-import/api/create-preview-transaction-import-action';

import { CategoriesStepWithImport } from './CategoriesStepWithImport';

const { assignDefaultCategories, completeOnboarding, replace } = vi.hoisted(() => ({
  assignDefaultCategories: vi.fn(),
  completeOnboarding: vi.fn(),
  replace: vi.fn(),
}));

vi.mock('@supertool/entities/src/session/ui/SessionExpiredMessage', () => ({
  SessionExpiredMessage: () => 'session expired',
}));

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
    <CategoriesStepWithImport
      assignDefaultsAction={assignDefaultCategories}
      completeAction={completeOnboarding}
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

describe('CategoriesStepWithImport', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('shows the counts of an import and offers to continue', async () => {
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

const waitForDisabled = async (nameList: string[], expected: boolean): Promise<void> => {
  await waitFor(() => {
    for (const name of nameList) {
      expect(screen.getByRole('button', { name })).toHaveProperty('disabled', expected);
    }
  });
};

const startImport = async (): Promise<void> => {
  selectValidFile();
  fireEvent.click(screen.getByRole('button', { name: 'previewButton' }));
  fireEvent.click(await screen.findByRole('button', { name: 'executeButton' }));
  await screen.findByRole('button', { name: 'importing' });
};

describe('CategoriesStepWithImport: one action at a time', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('locks its own buttons while an import runs', async () => {
    const execution = prepareDeferred<Awaited<ReturnType<ExecuteTransactionImportAction>>>();
    previewImportAction.mockResolvedValue({ status: 'success', preview: PREVIEW });
    executeImportAction.mockReturnValue(execution.promise);
    renderStep();

    await startImport();
    await waitForDisabled(['useDefaultsButton', 'skipButton'], true);

    execution.resolve({ status: 'success', report: REPORT });
    await screen.findByText('importResultTitle');
    await waitForDisabled(['useDefaultsButton', 'skipButton'], false);
  });

  it('hides the message of a failed request when a file is checked', async () => {
    completeOnboarding.mockResolvedValue({ status: 'error', code: 'UNKNOWN' });
    previewImportAction.mockResolvedValue({ status: 'success', preview: PREVIEW });
    renderStep();
    fireEvent.click(screen.getByRole('button', { name: 'skipButton' }));
    await screen.findByRole('alert');
    await waitForDisabled(['skipButton'], false);

    selectValidFile();
    fireEvent.click(screen.getByRole('button', { name: 'previewButton' }));
    await screen.findByRole('button', { name: 'executeButton' });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('locks the import, which keeps its text, while the default categories are added', async () => {
    const assignment = prepareDeferred<typeof DEFAULTS_RESULT>();
    assignDefaultCategories.mockReturnValue(assignment.promise);
    renderStep();
    selectValidFile();

    fireEvent.click(screen.getByRole('button', { name: 'useDefaultsButton' }));
    await waitForDisabled(['previewButton'], true);
    expect(screen.queryByRole('button', { name: 'previewing' })).toBeNull();

    assignment.resolve(DEFAULTS_RESULT);
    await screen.findByText('defaultsResultTitle');
    await waitForDisabled(['previewButton'], false);
  });
});
