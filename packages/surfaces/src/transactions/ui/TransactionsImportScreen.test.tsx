import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { ExecuteTransactionImportAction } from '@supertool/features/src/transactions-import/api/create-execute-transaction-import-action';
import type { PreviewTransactionImportAction } from '@supertool/features/src/transactions-import/api/create-preview-transaction-import-action';

import { TestMessages } from './test-support/TestMessages';
import { TransactionsImportScreen } from './TransactionsImportScreen';

vi.mock('@supertool/lib/src/i18n-navigation/navigation', async () => {
  const { TestLink } = await import('./test-support/TestLink');

  return { Link: TestLink };
});

const previewImport = vi.fn<PreviewTransactionImportAction>().mockResolvedValue({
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
const executeImport = vi.fn<ExecuteTransactionImportAction>().mockResolvedValue({
  status: 'success',
  report: {
    inserted: 2,
    skippedDuplicates: 0,
    topLevelCategoriesCreated: 0,
    childCategoriesCreated: 0,
    nearDuplicateClusterList: [],
  },
});

describe('TransactionsImportScreen', () => {
  it('previews and imports a file with the actions of its host', async () => {
    render(
      <TransactionsImportScreen
        previewTransactionImportAction={previewImport}
        executeTransactionImportAction={executeImport}
      />,
      { wrapper: TestMessages },
    );

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Import a file');
    fireEvent.change(screen.getByLabelText('Upload file'), {
      target: { files: [new File(['[]'], 'transactions.json')] },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Preview import' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Import 2 transactions' }));

    await screen.findByText('Transactions imported: 2');
    expect(previewImport).toHaveBeenCalledOnce();
    expect(executeImport).toHaveBeenCalledOnce();
  });
});
