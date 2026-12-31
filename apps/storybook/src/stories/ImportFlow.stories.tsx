import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ComponentProps } from 'react';

import { NextIntlClientProvider } from 'next-intl';
import { expect, fn, mocked, userEvent, within } from 'storybook/test';

import { ImportFlow } from '@supertool/features/src/transactions-import/ui/ImportFlow';

type PreviewAction = ComponentProps<typeof ImportFlow>['previewAction'];
type ExecuteAction = ComponentProps<typeof ImportFlow>['executeAction'];
type PreviewState = Awaited<ReturnType<PreviewAction>>;
type ExecuteState = Awaited<ReturnType<ExecuteAction>>;

const MESSAGES = {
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
    previewHint:
      'Rows that were imported before are recognized by their content: if you add, remove or move rows and import the file again, only the new rows are added. Amounts with more than two decimal places are rounded half-up during import.',
    executeButton: 'Import {count, plural, one {# transaction} other {# transactions}}',
    importing: 'Importing…',
    rowErrorsTitle: 'Row errors',
    rowErrorsShown: 'Showing the first {shownCount, number} of {totalCount, number} errors.',
    outdatedPreviewTitle: 'The data changed after the preview, so nothing was imported.',
    outdatedPreviewDescription:
      'The preview now shows the current numbers. Check them before you import.',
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
    rowErrors: {
      INVALID_DATE:
        'Row {rowNumber}: "Date" must be a day that exists, as MM/DD/YYYY or YYYY-MM-DD, with or without a time after a space',
      INVALID_CATEGORY: 'Row {rowNumber}: "Category" must be a non-empty string',
      INVALID_TYPE: 'Row {rowNumber}: "Type" must be "Expense" or "Income"',
      INVALID_AMOUNT:
        'Row {rowNumber}: "Amount" must be a number greater than 0 after rounding to two decimal places',
      INVALID_CURRENCY: 'Row {rowNumber}: "Currency" must be a known ISO 4217 currency code',
      INVALID_SUBCATEGORY: 'Row {rowNumber}: "Subcategory" must be a string when present',
      NOT_AN_OBJECT:
        'Row {rowNumber}: must be an object with Date, Category, Type, Amount and Currency fields',
    },
  },
};

const LISTED_ERROR_COUNT = 50;
const TOTAL_ERROR_COUNT = 60;
const ROW_NUMBER_OFFSET = 1;

const PREVIEW_STATE: PreviewState = {
  status: 'success',
  preview: {
    totalRows: 6,
    newRows: 6,
    duplicateRows: 0,
    topLevelCategoriesToCreateList: ['Groceries', 'Transport', 'Salary', 'Freelance'],
    childCategoriesToCreateList: ['Market', 'Taxi'],
    nearDuplicateClusterList: [],
    previewToken: 'preview-token',
  },
};

const NEW_PREVIEW_STATE: PreviewState = {
  status: 'success',
  preview: {
    totalRows: 6,
    newRows: 4,
    duplicateRows: 2,
    topLevelCategoriesToCreateList: ['Transport', 'Salary', 'Freelance'],
    childCategoriesToCreateList: ['Taxi'],
    nearDuplicateClusterList: [],
    previewToken: 'new-preview-token',
  },
};

const ROW_ERRORS_STATE: PreviewState = {
  status: 'error',
  code: 'VALIDATION_ERROR',
  rowErrorList: Array.from({ length: LISTED_ERROR_COUNT }, (_item, index) => ({
    rowNumber: index + ROW_NUMBER_OFFSET,
    reason: 'INVALID_TYPE',
    message: `Row ${index + ROW_NUMBER_OFFSET}: "Type" must be "Expense" or "Income"`,
  })),
  rowErrorCount: TOTAL_ERROR_COUNT,
};

const FAILED_PREVIEW_STATE: PreviewState = { status: 'error', code: 'UNKNOWN' };
const CONFLICT_STATE: ExecuteState = { status: 'error', code: 'CONFLICT' };

const OUTDATED_TITLE = 'The data changed after the preview, so nothing was imported.';
const OUTDATED_DESCRIPTION =
  'The preview now shows the current numbers. Check them before you import.';

const startPreview = async (canvasElement: HTMLElement): Promise<void> => {
  const canvas = within(canvasElement);

  await userEvent.upload(
    canvas.getByLabelText('Upload file'),
    new File(['[]'], 'transactions.json', { type: 'application/json' }),
  );
  await userEvent.click(canvas.getByRole('button', { name: 'Preview import' }));
};

const startOutdatedImport = async (canvasElement: HTMLElement): Promise<void> => {
  await startPreview(canvasElement);
  await userEvent.click(
    await within(canvasElement).findByRole('button', { name: 'Import 6 transactions' }),
  );
};

const meta = {
  title: 'Features/ImportFlow',
  component: ImportFlow,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  args: {
    previewAction: fn<PreviewAction>(async () => PREVIEW_STATE),
    executeAction: fn<ExecuteAction>(async () => CONFLICT_STATE),
    onImported: fn(),
  },
  decorators: [
    (Story) => (
      <NextIntlClientProvider locale="en" messages={MESSAGES}>
        <div style={{ width: 640, maxWidth: '100%' }}>
          <Story />
        </div>
      </NextIntlClientProvider>
    ),
  ],
} satisfies Meta<typeof ImportFlow>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const RowErrorsBeyondTheList: Story = {
  args: { previewAction: fn<PreviewAction>(async () => ROW_ERRORS_STATE) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await startPreview(canvasElement);

    await expect(await canvas.findByText('Showing the first 50 of 60 errors.')).toBeVisible();
    await expect(canvas.getAllByRole('listitem')).toHaveLength(LISTED_ERROR_COUNT);
  },
};

export const OutdatedPreview: Story = {
  beforeEach: ({ args }) => {
    mocked(args.previewAction)
      .mockResolvedValueOnce(PREVIEW_STATE)
      .mockResolvedValueOnce(NEW_PREVIEW_STATE);
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await startOutdatedImport(canvasElement);

    await expect(await canvas.findByText(OUTDATED_TITLE)).toBeVisible();
    await expect(canvas.getByText(OUTDATED_DESCRIPTION)).toBeVisible();
    await expect(
      await canvas.findByRole('button', { name: 'Import 4 transactions' }),
    ).toBeEnabled();
  },
};

export const OutdatedPreviewFailed: Story = {
  beforeEach: ({ args }) => {
    mocked(args.previewAction)
      .mockResolvedValueOnce(PREVIEW_STATE)
      .mockResolvedValueOnce(FAILED_PREVIEW_STATE);
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await startOutdatedImport(canvasElement);

    await expect(await canvas.findByText(OUTDATED_TITLE)).toBeVisible();
    await expect(canvas.getByText('Something went wrong. Please try again.')).toBeVisible();
    await expect(canvas.queryByText(OUTDATED_DESCRIPTION)).toBeNull();
    await expect(await canvas.findByRole('button', { name: 'Preview import' })).toBeEnabled();
  },
};

export const OutdatedPreviewEmbedded: Story = {
  ...OutdatedPreview,
  args: { variant: 'embedded' },
};
