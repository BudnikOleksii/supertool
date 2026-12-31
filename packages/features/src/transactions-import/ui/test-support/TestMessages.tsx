import type { FC, PropsWithChildren } from 'react';

import { NextIntlClientProvider } from 'next-intl';

import type { LocaleCode } from '@supertool/config/src/i18n/locales';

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
    nearDuplicateResultDescription: 'These names look alike, but they are separate categories:',
    previewHint: 'Rows that were imported before are recognized by their content.',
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
      unsupportedFileType: 'Unsupported file type.',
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
  session: { expired: 'The session is over. <link>Sign in</link> again.' },
};

interface Props extends PropsWithChildren {
  locale?: LocaleCode;
}

export const TestMessages: FC<Props> = ({ children, locale = 'en' }) => (
  <NextIntlClientProvider locale={locale} messages={MESSAGES}>
    {children}
  </NextIntlClientProvider>
);
