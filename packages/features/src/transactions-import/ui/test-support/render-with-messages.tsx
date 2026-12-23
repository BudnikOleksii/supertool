import type { RenderResult } from '@testing-library/react';
import type { ReactNode } from 'react';

import { render } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';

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
    previewHint: 'Duplicate detection applies to unmodified re-uploads of the same file.',
    executeButton: 'Import {count, plural, one {# transaction} other {# transactions}}',
    importing: 'Importing…',
    rowErrorsTitle: 'Row errors',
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
      VALIDATION_ERROR: 'The file could not be imported.',
      UNKNOWN: 'Something went wrong. Please try again.',
    },
  },
  session: { expired: 'The session is over. <link>Sign in</link> again.' },
};

export const renderWithMessages = (ui: ReactNode): RenderResult =>
  render(ui, {
    wrapper: ({ children }) => (
      <NextIntlClientProvider locale="en" messages={MESSAGES}>
        {children}
      </NextIntlClientProvider>
    ),
  });
