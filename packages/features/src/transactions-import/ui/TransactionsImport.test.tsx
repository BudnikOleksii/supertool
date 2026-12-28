import type { ComponentProps } from 'react';

import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { ExecuteTransactionImportAction } from '../api/create-execute-transaction-import-action';
import type { PreviewTransactionImportAction } from '../api/create-preview-transaction-import-action';

import { TestMessages } from './test-support/TestMessages';
import { TransactionsImport } from './TransactionsImport';

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: ({ children, ...props }: ComponentProps<'a'>) => <a {...props}>{children}</a>,
}));

const previewAction = vi.fn<PreviewTransactionImportAction>().mockResolvedValue({
  status: 'success',
  preview: {
    totalRows: 2,
    newRows: 2,
    duplicateRows: 0,
    topLevelCategoriesToCreateList: [],
    childCategoriesToCreateList: [],
    nearDuplicateClusterList: [],
    previewToken: 'preview-token',
  },
});

const executeAction = vi.fn<ExecuteTransactionImportAction>().mockResolvedValue({
  status: 'success',
  report: {
    inserted: 2,
    skippedDuplicates: 0,
    topLevelCategoriesCreated: 0,
    childCategoriesCreated: 0,
    nearDuplicateClusterList: [],
  },
});

describe('TransactionsImport', () => {
  it('replaces the flow with the report after the import', async () => {
    render(<TransactionsImport previewAction={previewAction} executeAction={executeAction} />, {
      wrapper: TestMessages,
    });

    fireEvent.change(screen.getByLabelText('Upload file'), {
      target: { files: [new File(['[]'], 'transactions.json')] },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Preview import' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Import 2 transactions' }));

    await screen.findByText('Transactions imported: 2');
    expect(screen.queryByText('transactions.json')).toBeNull();
    expect(screen.queryByText('Drag and drop your file here')).toBeNull();
  });
});
