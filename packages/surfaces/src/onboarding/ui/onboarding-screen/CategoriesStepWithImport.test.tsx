import type { Mock } from 'vitest';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';

import type { ExecuteTransactionImportAction } from '@supertool/features/src/transactions-import/api/create-execute-transaction-import-action';
import type { PreviewTransactionImportAction } from '@supertool/features/src/transactions-import/api/create-preview-transaction-import-action';
import { prepareDeferred } from '@supertool/port-fakes/src/prepare-deferred';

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

const MESSAGES = {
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
    defaultsResultTopLevel: '{count, plural, one {# category} other {# categories}}',
    defaultsResultChildren: '{count, plural, one {# subcategory} other {# subcategories}}',
    orDivider: 'or',
    importSectionLabel: 'Import transactions from a file',
    importResultTitle: 'Import complete',
    importResultInserted:
      '{count, plural, one {# transaction imported} other {# transactions imported}}',
    importResultSkipped: '{count, plural, one {# duplicate skipped} other {# duplicates skipped}}',
    importResultCategoriesCreated:
      '{count, plural, one {# category created} other {# categories created}}',
    importResultSubcategoriesCreated:
      '{count, plural, one {# subcategory created} other {# subcategories created}}',
    skipButton: 'Skip for now',
    errors: {
      currencyRequired: 'Choose a currency to continue.',
      VALIDATION_ERROR: 'Please check your input and try again.',
      NOT_FOUND: 'Your account could not be found. Please sign in again.',
      CONFLICT: 'Some of these categories already exist.',
      UNKNOWN: 'Something went wrong. Please try again.',
    },
  },
  transactionsImport: {
    dropzoneLabel: 'Upload file',
    dropzoneDescription: 'Select a JSON or CSV file with transactions',
    dropzoneInstruction: 'Drag and drop your file here',
    dropzoneBrowse: 'Browse files',
    dropzoneHint: 'Accepted formats: .json, .csv — up to {maxSize}',
    replaceFile: 'Replace file',
    clearFile: 'Remove file',
    previewButton: 'Preview import',
    previewing: 'Analyzing file…',
    previewTitle: 'Import preview',
    totalRows: 'Total rows: {count}',
    newRows: 'New rows: {count}',
    duplicateRows: 'Duplicate rows: {count}',
    topLevelCategoriesToCreate: 'Categories to create',
    childCategoriesToCreate: 'Subcategories to create',
    nearDuplicateWarningTitle: 'Similar category names found',
    nearDuplicateWarningDescription:
      'These names look alike and will be created as separate categories:',
    nearDuplicateResultDescription: 'These names look alike, but they are separate categories:',
    previewHint:
      'Rows that were imported before are recognized by their content: if you add, remove or move rows and import the file again, only the new rows are added. Amounts with more than two decimal places are rounded half-up during import.',
    executeButton: 'Import {count, plural, one {# transaction} other {# transactions}}',
    importing: 'Importing…',
    rowErrorsTitle: 'Row errors',
    rowErrorsShown: 'Showing the first {shownCount, number} of {totalCount, number} errors.',
    outdatedPreviewTitle: 'The data changed after the preview, so nothing was imported.',
    outdatedPreviewDescription:
      'The preview now shows the current numbers. Check them before you import.',
    resultTitle: 'Import complete',
    resultInserted: 'Transactions imported: {count}',
    resultSkippedDuplicates: 'Duplicates skipped: {count}',
    resultTopLevelCategoriesCreated: 'Categories created: {count}',
    resultChildCategoriesCreated: 'Subcategories created: {count}',
    goToTransactions: 'View transactions',
    goToDashboard: 'Open dashboard',
    errors: {
      unsupportedFileType: 'Unsupported file type. Only .json and .csv files are accepted.',
      fileEmpty: 'The file is empty.',
      fileTooLarge: 'The file is larger than {maxSize}. Choose a smaller file.',
      NO_TRANSACTIONS: 'The file has no transactions. Choose a file with at least one transaction.',
      INVALID_JSON: 'The file is not valid JSON. Check its content or export it again.',
      NOT_A_LIST:
        'The JSON file does not hold a list of transactions. Choose a file whose content is a list.',
      INVALID_CSV:
        'The file is not valid CSV. Check that every row has the same number of columns and that every quote is closed.',
      MISSING_COLUMNS:
        'The first line of the file must name every required column. Missing: {missingColumns}.',
      TOO_MANY_ROWS:
        'The file has too many rows. The limit is {maxRows, number}. Choose a file with fewer rows.',
      VALIDATION_ERROR: 'The file could not be imported. Check the file and try again.',
      invalidRows:
        'The file could not be imported. Review the issues below, fix the file, and try again.',
      UNKNOWN: 'Something went wrong. Please try again.',
    },
  },
};

const previewImportAction = vi.fn<PreviewTransactionImportAction>();
const executeImportAction = vi.fn<ExecuteTransactionImportAction>();

const PREVIEW = {
  totalRows: 2,
  newRows: 2,
  duplicateRows: 0,
  topLevelCategoriesToCreateList: ['Food'],
  childCategoriesToCreateList: [],
  nearDuplicateClusterList: [],
  previewToken: 'preview-token',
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
    <NextIntlClientProvider locale="en" messages={MESSAGES}>
      <CategoriesStepWithImport
        assignDefaultsAction={assignDefaultCategories}
        completeAction={completeOnboarding}
        previewImportAction={previewImportAction}
        executeImportAction={executeImportAction}
      />
    </NextIntlClientProvider>,
  );
};

const selectValidFile = (): void => {
  fireEvent.change(screen.getByLabelText('Upload file'), {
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
    fireEvent.click(screen.getByRole('button', { name: 'Preview import' }));

    fireEvent.click(await screen.findByRole('button', { name: 'Import 2 transactions' }));

    await screen.findByText('Import complete');
    screen.getByText('2 transactions imported');
    screen.getByRole('button', { name: 'Continue' });
  });
});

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
  fireEvent.click(screen.getByRole('button', { name: 'Preview import' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Import 2 transactions' }));
  await screen.findByRole('button', { name: 'Importing…' });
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
    await waitForDisabled(['Use default categories', 'Skip for now'], true);

    execution.resolve({ status: 'success', report: REPORT });
    await screen.findByText('Import complete');
    await waitForDisabled(['Use default categories', 'Skip for now'], false);
  });

  it('hides the message of a failed request when a file is checked', async () => {
    completeOnboarding.mockResolvedValue({ status: 'error', code: 'UNKNOWN' });
    previewImportAction.mockResolvedValue({ status: 'success', preview: PREVIEW });
    renderStep();
    fireEvent.click(screen.getByRole('button', { name: 'Skip for now' }));
    await screen.findByRole('alert');
    await waitForDisabled(['Skip for now'], false);

    selectValidFile();
    fireEvent.click(screen.getByRole('button', { name: 'Preview import' }));
    await screen.findByRole('button', { name: 'Import 2 transactions' });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('locks the import, which keeps its text, while the default categories are added', async () => {
    const assignment = prepareDeferred<typeof DEFAULTS_RESULT>();
    assignDefaultCategories.mockReturnValue(assignment.promise);
    renderStep();
    selectValidFile();

    fireEvent.click(screen.getByRole('button', { name: 'Use default categories' }));
    await waitForDisabled(['Preview import'], true);
    expect(screen.queryByRole('button', { name: 'Analyzing file…' })).toBeNull();

    assignment.resolve(DEFAULTS_RESULT);
    await screen.findByText('Default categories added');
    await waitForDisabled(['Preview import'], false);
  });
});

const PREVIEWS_OF_OUTDATED_IMPORT = 2;
const OUTDATED_TITLE = 'The data changed after the preview, so nothing was imported.';

const NEW_PREVIEW = {
  ...PREVIEW,
  topLevelCategoriesToCreateList: [],
  previewToken: 'new-preview-token',
};

type PreviewState = Awaited<ReturnType<PreviewTransactionImportAction>>;

const startOutdatedImport = async (newPreview: Promise<PreviewState>): Promise<void> => {
  previewImportAction
    .mockResolvedValueOnce({ status: 'success', preview: PREVIEW })
    .mockReturnValueOnce(newPreview);
  executeImportAction.mockResolvedValueOnce({ status: 'error', code: 'CONFLICT' });
  renderStep();
  await startImport();
};

describe('CategoriesStepWithImport: an out-of-date preview', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('locks its own buttons until the new preview is shown, and reports no import', async () => {
    const newPreview = prepareDeferred<PreviewState>();
    await startOutdatedImport(newPreview.promise);
    await waitFor(() => {
      expect(previewImportAction).toHaveBeenCalledTimes(PREVIEWS_OF_OUTDATED_IMPORT);
    });

    await waitForDisabled(['Use default categories', 'Skip for now'], true);

    newPreview.resolve({ status: 'success', preview: NEW_PREVIEW });
    await screen.findByText(OUTDATED_TITLE);
    await waitForDisabled(['Use default categories', 'Skip for now'], false);
    expect(screen.queryByText('Import complete')).toBeNull();
  });

  it('shows the message with the new preview and imports after the second click', async () => {
    await startOutdatedImport(Promise.resolve({ status: 'success', preview: NEW_PREVIEW }));
    executeImportAction.mockResolvedValueOnce({ status: 'success', report: REPORT });

    await screen.findByText(OUTDATED_TITLE);
    screen.getByText('The preview now shows the current numbers. Check them before you import.');
    expect(screen.queryByText('Food')).toBeNull();

    fireEvent.click(await screen.findByRole('button', { name: 'Import 2 transactions' }));

    await screen.findByText('Import complete');
    screen.getByText('2 transactions imported');
    expect(screen.queryByText(OUTDATED_TITLE)).toBeNull();
  });
});

const SESSION_TEXT = 'session expired';
const UNKNOWN_TEXT = 'Something went wrong. Please try again.';

const getAlertTextList = (): (string | null)[] =>
  screen.queryAllByRole('alert').map((alert) => alert.textContent);

const retryAfterFailure = async (buttonName: string, runningName: string): Promise<void> => {
  const retryButton = await screen.findByRole('button', { name: buttonName });
  expect(getAlertTextList()).toEqual([SESSION_TEXT]);

  fireEvent.click(retryButton);
  await screen.findByRole('button', { name: runningName });
};

const expectOnlyNewFailure = async (): Promise<void> => {
  await screen.findByText(UNKNOWN_TEXT);
  expect(getAlertTextList()).toEqual([UNKNOWN_TEXT]);
};

describe('CategoriesStepWithImport: the message of a failed preview or import', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('goes away while the next preview runs, and only a new failure is shown', async () => {
    const nextPreview = prepareDeferred<PreviewState>();
    previewImportAction
      .mockResolvedValueOnce({ status: 'error', code: 'UNAUTHORIZED' })
      .mockReturnValueOnce(nextPreview.promise);
    renderStep();
    selectValidFile();
    fireEvent.click(screen.getByRole('button', { name: 'Preview import' }));

    await retryAfterFailure('Preview import', 'Analyzing file…');
    expect(screen.queryByRole('alert')).toBeNull();

    nextPreview.resolve({ status: 'error', code: 'UNKNOWN' });
    await expectOnlyNewFailure();
  });

  it('goes away while the next import runs, and only a new failure is shown', async () => {
    const execution = prepareDeferred<Awaited<ReturnType<ExecuteTransactionImportAction>>>();
    previewImportAction.mockResolvedValueOnce({ status: 'success', preview: PREVIEW });
    executeImportAction
      .mockResolvedValueOnce({ status: 'error', code: 'UNAUTHORIZED' })
      .mockReturnValueOnce(execution.promise);
    renderStep();
    await startImport();

    await retryAfterFailure('Import 2 transactions', 'Importing…');
    expect(screen.queryByRole('alert')).toBeNull();

    execution.resolve({ status: 'error', code: 'UNKNOWN' });
    await expectOnlyNewFailure();
  });
});

const REFUSAL_CASE_LIST: { state: PreviewState; message: string }[] = [
  {
    state: { status: 'error', code: 'MISSING_COLUMNS', missingColumnList: ['Type', 'Amount'] },
    message: 'The first line of the file must name every required column. Missing: Type, Amount.',
  },
  {
    state: { status: 'error', code: 'VALIDATION_ERROR' },
    message: 'The file could not be imported. Check the file and try again.',
  },
];

describe('CategoriesStepWithImport: a file that is refused as a whole', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it.each(REFUSAL_CASE_LIST)('shows the text of $state.code', async ({ state, message }) => {
    previewImportAction.mockResolvedValueOnce(state);
    renderStep();
    selectValidFile();
    fireEvent.click(screen.getByRole('button', { name: 'Preview import' }));

    await screen.findByText(message);
    expect(getAlertTextList()).toEqual([message]);
  });
});

interface ActionAnswer {
  status: 'error';
  code: 'CONFLICT';
}

const CONFLICT_TEXT = 'Some of these categories already exist.';

const showFailedPreview = async (): Promise<void> => {
  previewImportAction.mockResolvedValueOnce({ status: 'error', code: 'UNAUTHORIZED' });
  renderStep();
  selectValidFile();
  fireEvent.click(screen.getByRole('button', { name: 'Preview import' }));
  await screen.findByText(SESSION_TEXT);
};

const showFailedImport = async (): Promise<void> => {
  previewImportAction.mockResolvedValueOnce({ status: 'success', preview: PREVIEW });
  executeImportAction.mockResolvedValueOnce({ status: 'error', code: 'UNAUTHORIZED' });
  renderStep();
  await startImport();
  await screen.findByText(SESSION_TEXT);
};

const showOutdatedPreview = async (): Promise<void> => {
  await startOutdatedImport(Promise.resolve({ status: 'success', preview: NEW_PREVIEW }));
  await screen.findByText(OUTDATED_TITLE);
};

const holdRequest = (action: Mock): (() => void) => {
  const request = prepareDeferred<ActionAnswer>();
  const failRequest = (): void => {
    request.resolve({ status: 'error', code: 'CONFLICT' });
  };
  onTestFinished(failRequest);
  action.mockReturnValueOnce(request.promise);

  return failRequest;
};

const MESSAGE_CASE_LIST = [
  { message: 'a failed preview', show: showFailedPreview, keptButton: 'Preview import' },
  { message: 'a failed import', show: showFailedImport, keptButton: 'Import 2 transactions' },
  {
    message: 'an out-of-date preview',
    show: showOutdatedPreview,
    keptButton: 'Import 2 transactions',
  },
];

describe.each([
  { buttonName: 'Use default categories', action: assignDefaultCategories },
  { buttonName: 'Skip for now', action: completeOnboarding },
])('CategoriesStepWithImport: "$buttonName" after a message', ({ buttonName, action }) => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it.each(MESSAGE_CASE_LIST)(
    'removes the one of $message at once, and shows only its own failure',
    async ({ show, keptButton }) => {
      const failRequest = holdRequest(action);
      await show();
      await waitForDisabled([keptButton, buttonName], false);

      fireEvent.click(screen.getByRole('button', { name: buttonName }));
      await waitForDisabled([keptButton, buttonName], true);

      expect(getAlertTextList()).toEqual([]);
      screen.getByText('transactions.json');

      failRequest();
      await screen.findByText(CONFLICT_TEXT);
      expect(getAlertTextList()).toEqual([CONFLICT_TEXT]);
    },
  );
});
