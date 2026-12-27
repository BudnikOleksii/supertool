import type { ComponentProps } from 'react';

import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { TransactionImportResponseDto } from '@supertool/core/src/api-contract/types.gen';

import type { ExecuteTransactionImportAction } from '../api/create-execute-transaction-import-action';
import type { PreviewTransactionImportAction } from '../api/create-preview-transaction-import-action';

import { ImportFlow } from './ImportFlow';
import { TestMessages } from './test-support/TestMessages';

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: ({ children, ...props }: ComponentProps<'a'>) => <a {...props}>{children}</a>,
}));

const PREVIEW = {
  totalRows: 2,
  newRows: 2,
  duplicateRows: 0,
  topLevelCategoriesToCreateList: ['Food'],
  childCategoriesToCreateList: [],
  nearDuplicateClusterList: [],
  previewToken: 'preview-token',
};

const REPORT: TransactionImportResponseDto = {
  inserted: 2,
  skippedDuplicates: 0,
  topLevelCategoriesCreated: 1,
  childCategoriesCreated: 0,
  nearDuplicateClusterList: [],
};

const FILE = new File(['[]'], 'transactions.json');

const previewAction = vi.fn<PreviewTransactionImportAction>();
const executeAction = vi.fn<ExecuteTransactionImportAction>();
const onImported = vi.fn<(report: TransactionImportResponseDto) => void>();
const onPendingChange = vi.fn<(isPending: boolean) => void>();

const renderFlow = ({ disabled = false }: { disabled?: boolean } = {}): void => {
  render(
    <ImportFlow
      previewAction={previewAction}
      executeAction={executeAction}
      disabled={disabled}
      onPendingChange={onPendingChange}
      onImported={onImported}
    />,
    { wrapper: TestMessages },
  );
};

const getSentFileName = (action: typeof previewAction | typeof executeAction): unknown => {
  const [formData] = action.mock.lastCall ?? [];

  const file = formData?.get('file');

  return file instanceof File ? file.name : file;
};

const selectFile = (file: File): void => {
  fireEvent.change(screen.getByLabelText('Upload file'), { target: { files: [file] } });
};

const clickPreview = (): void => {
  fireEvent.click(screen.getByRole('button', { name: 'Preview import' }));
};

const runPreview = (): void => {
  selectFile(FILE);
  clickPreview();
};

const clickTwiceAtOnce = async (button: HTMLElement): Promise<void> => {
  await act(async () => {
    button.click();
    button.click();
  });
};

const findImportButton = async (): Promise<HTMLElement> =>
  screen.findByRole('button', { name: 'Import 2 transactions' });

afterEach(() => {
  vi.resetAllMocks();
});

describe('ImportFlow: the file', () => {
  it('shows only the dropzone before a file is selected', () => {
    renderFlow();

    screen.getByText('Drag and drop your file here');
    expect(screen.queryByRole('button', { name: 'Preview import' })).toBeNull();
  });

  it('rejects an unsupported file with a message and offers no preview', () => {
    renderFlow();

    selectFile(new File(['x'], 'notes.txt'));

    screen.getByText('Unsupported file type.');
    expect(screen.queryByRole('button', { name: 'Preview import' })).toBeNull();
  });

  it('checks a dropped file like a chosen one', () => {
    renderFlow();

    fireEvent.drop(screen.getByText('Drag and drop your file here'), {
      dataTransfer: { files: [new File(['x'], 'notes.txt')] },
    });

    screen.getByText('Unsupported file type.');
    expect(screen.queryByRole('button', { name: 'Preview import' })).toBeNull();
  });

  it('forgets the preview when the file is removed', async () => {
    previewAction.mockResolvedValue({ status: 'success', preview: PREVIEW });
    renderFlow();
    runPreview();
    await findImportButton();

    fireEvent.click(screen.getByRole('button', { name: 'Remove file' }));

    expect(screen.queryByText('Import preview')).toBeNull();
    screen.getByText('Drag and drop your file here');
  });
});

describe('ImportFlow: the preview', () => {
  it('sends the chosen file and shows what the import will do', async () => {
    previewAction.mockResolvedValue({ status: 'success', preview: PREVIEW });
    renderFlow();
    runPreview();

    await screen.findByText('New rows: 2');
    expect(previewAction).toHaveBeenCalledOnce();
    expect(getSentFileName(previewAction)).toBe('transactions.json');
    expect(executeAction).not.toHaveBeenCalled();
  });

  it('shows the errors of the rows and allows a retry', async () => {
    previewAction.mockResolvedValue({
      status: 'error',
      code: 'VALIDATION_ERROR',
      rowErrorList: ['Row 1: amount is invalid'],
    });
    renderFlow();
    runPreview();

    await screen.findByText('Row 1: amount is invalid');
    await screen.findByRole('button', { name: 'Preview import' });
  });

  it('shows the general message and allows a retry when the action rejects', async () => {
    previewAction.mockRejectedValue(new Error('network failure'));
    renderFlow();
    runPreview();

    await screen.findByText('Something went wrong. Please try again.');
    await screen.findByRole('button', { name: 'Preview import' });
  });
});

describe('ImportFlow: the import', () => {
  it('hands the report to its host', async () => {
    previewAction.mockResolvedValue({ status: 'success', preview: PREVIEW });
    executeAction.mockResolvedValue({ status: 'success', report: REPORT });
    renderFlow();
    runPreview();

    fireEvent.click(await findImportButton());

    await vi.waitFor(() => {
      expect(onImported).toHaveBeenCalledExactlyOnceWith(REPORT);
    });
    expect(getSentFileName(executeAction)).toBe('transactions.json');
  });

  it('disables the import button while the import runs', async () => {
    previewAction.mockResolvedValue({ status: 'success', preview: PREVIEW });
    const finishList: (() => void)[] = [];
    executeAction.mockReturnValue(
      new Promise((resolve) => {
        finishList.push(() => {
          resolve({ status: 'success', report: REPORT });
        });
      }),
    );
    renderFlow();
    runPreview();

    fireEvent.click(await findImportButton());

    const button = await screen.findByRole('button', { name: 'Importing…' });
    expect(button).toHaveProperty('disabled', true);

    finishList.forEach((finish) => {
      finish();
    });
    await vi.waitFor(() => {
      expect(onImported).toHaveBeenCalledOnce();
    });
  });

  it.each([
    ['the action rejects', undefined, 'Something went wrong. Please try again.'],
    ['the session is over', 'UNAUTHORIZED', 'The session is over. Sign in again.'],
  ] as const)('keeps the preview and allows a retry when %s', async (_name, code, text) => {
    previewAction.mockResolvedValue({ status: 'success', preview: PREVIEW });
    executeAction.mockImplementation(async () => {
      if (code === undefined) {
        throw new Error('network failure');
      }

      return { status: 'error', code };
    });
    renderFlow();
    runPreview();

    fireEvent.click(await findImportButton());

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(text);
    screen.getByText('Import preview');
    await findImportButton();
    expect(onImported).not.toHaveBeenCalled();
  });
});

describe('ImportFlow: its host', () => {
  it('hears when a step starts and when it ends', async () => {
    previewAction.mockResolvedValue({ status: 'success', preview: PREVIEW });
    renderFlow();
    runPreview();

    expect(onPendingChange.mock.calls).toEqual([[true]]);
    await findImportButton();
    expect(onPendingChange.mock.calls).toEqual([[true], [false]]);
  });

  it('can lock every control', () => {
    renderFlow({ disabled: true });

    expect(screen.getByLabelText('Upload file')).toHaveProperty('disabled', true);
    expect(screen.getByRole('button', { name: 'Browse files' })).toHaveProperty('disabled', true);
  });
});

describe('ImportFlow: two clicks at once', () => {
  it('starts one preview and one import', async () => {
    previewAction.mockResolvedValue({ status: 'success', preview: PREVIEW });
    executeAction.mockResolvedValue({ status: 'success', report: REPORT });
    renderFlow();
    selectFile(FILE);

    await clickTwiceAtOnce(screen.getByRole('button', { name: 'Preview import' }));
    expect(previewAction).toHaveBeenCalledOnce();

    await clickTwiceAtOnce(await findImportButton());
    expect(executeAction).toHaveBeenCalledOnce();
    expect(onImported).toHaveBeenCalledOnce();
  });
});
