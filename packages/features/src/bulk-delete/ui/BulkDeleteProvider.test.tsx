import type { RenderResult } from '@testing-library/react';
import type { ComponentProps, ReactElement } from 'react';

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MAX_BULK_DELETE_IDS } from '@supertool/config/src/api-limits/transaction-bulk';

import type { BulkDeleteTransactionsAction } from '../api/create-bulk-delete-transactions-action';
import type { BulkDeleteResult } from '../model/bulk-delete-result';

import { BulkDeleteProvider } from './BulkDeleteProvider';
import { TransactionSelectCheckbox } from './TransactionSelectCheckbox';

const refresh = vi.hoisted(() => vi.fn());

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: ({ children, ...props }: ComponentProps<'a'>) => <a {...props}>{children}</a>,
  useRouter: () => ({ refresh }),
}));

const MESSAGES = {
  bulkDelete: {
    selectRow: 'Select transaction',
    selectedCount: '{count} selected',
    selectAllVisible: 'Select all',
    deselectAllVisible: 'Deselect all',
    clearSelection: 'Clear',
    deleteSelected: 'Delete selected',
    confirmTitle: 'Delete transactions?',
    confirmBody: 'Delete {count} transactions?',
    confirm: 'Yes, delete',
    cancel: 'Cancel',
    partial: 'Deleted {deleted}, failed {failed}.',
    totalFailure: 'None of {failed} could be deleted.',
    overCap: 'Up to {cap}.',
    errors: { UNKNOWN: 'Something went wrong.' },
  },
  session: { expired: 'The session is over. <link>Sign in</link> again.' },
};
const TOTAL_FAILURE: BulkDeleteResult = {
  status: 'success',
  deletedCount: 0,
  failedList: [
    { id: 'a', reason: 'NOT_FOUND' },
    { id: 'b', reason: 'NOT_FOUND' },
  ],
};

const bulkDeleteAction = vi.fn<BulkDeleteTransactionsAction>();

const prepareRows = (visibleIdList: string[]): ReactElement => (
  <NextIntlClientProvider locale="en" messages={MESSAGES}>
    <BulkDeleteProvider
      bulkDeleteAction={bulkDeleteAction}
      visibleIdList={visibleIdList}
      view={{ kind: 'byDate' }}
    >
      <TransactionSelectCheckbox id="a" />
      <TransactionSelectCheckbox id="b" />
    </BulkDeleteProvider>
  </NextIntlClientProvider>
);

const renderRows = (visibleIdList = ['a', 'b']): RenderResult => render(prepareRows(visibleIdList));

const clickButton = (name: string): void => {
  fireEvent.click(screen.getByRole('button', { name }));
};

const selectFirstRow = (): void => {
  const [firstRow] = screen.getAllByRole('checkbox');
  fireEvent.click(firstRow as HTMLElement);
};

const findAlertText = async (): Promise<string | null> => {
  const alert = await screen.findByRole('alert');

  return alert.textContent;
};

const closeDialog = async (): Promise<void> => {
  const cancelButton = screen.getByRole<HTMLButtonElement>('button', { name: 'Cancel' });
  await waitFor(() => {
    expect(cancelButton.disabled).toBe(false);
  });
  fireEvent.click(cancelButton);
  await waitFor(() => {
    expect(screen.queryByText('Delete transactions?')).toBeNull();
  });
};

const getCheckedList = (): (string | null)[] =>
  screen
    .getAllByRole('checkbox', { name: 'Select transaction', hidden: true })
    .map((checkbox) => checkbox.getAttribute('aria-checked'));

const confirmDeleteOfBothRows = (): void => {
  screen.getAllByRole('checkbox').forEach((checkbox) => {
    fireEvent.click(checkbox);
  });
  clickButton('Delete selected');
  clickButton('Yes, delete');
};

const deleteBothRows = (result: BulkDeleteResult): void => {
  bulkDeleteAction.mockResolvedValue(result);
  renderRows();
  confirmDeleteOfBothRows();
};

afterEach(() => {
  bulkDeleteAction.mockReset();
  refresh.mockReset();
});

describe('BulkDeleteProvider', () => {
  it('shows the action bar only while a row is selected', () => {
    renderRows();
    expect(screen.queryByRole('region')).toBeNull();

    selectFirstRow();
    screen.getByRole('region', { name: '1 selected' });

    clickButton('Clear');
    expect(screen.queryByRole('region')).toBeNull();
    expect(getCheckedList()).toEqual(['false', 'false']);
  });

  it('selects and deselects every visible row', () => {
    renderRows();
    selectFirstRow();

    clickButton('Select all');
    expect(getCheckedList()).toEqual(['true', 'true']);

    clickButton('Deselect all');
    expect(getCheckedList()).toEqual(['false', 'false']);
  });

  it('asks with the number of rows and deletes nothing on cancel', async () => {
    renderRows();
    selectFirstRow();

    clickButton('Delete selected');
    screen.getByText('Delete 1 transactions?');
    await closeDialog();

    expect(bulkDeleteAction).not.toHaveBeenCalled();
    expect(getCheckedList()).toEqual(['true', 'false']);
  });

  it('hands the rows and the view to the action, then clears the selection', async () => {
    deleteBothRows({ status: 'success', deletedCount: 2, failedList: [] });

    await waitFor(() => {
      expect(screen.queryByText('Delete transactions?')).toBeNull();
    });
    expect(bulkDeleteAction).toHaveBeenCalledExactlyOnceWith({
      idList: ['a', 'b'],
      view: { kind: 'byDate' },
    });
    expect(screen.queryByRole('region')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('a selected row that leaves the list', () => {
  it('leaves the selection and the next delete too', async () => {
    bulkDeleteAction.mockResolvedValue({ status: 'success', deletedCount: 1, failedList: [] });
    const { rerender } = renderRows();
    selectFirstRow();
    clickButton('Select all');

    rerender(prepareRows(['b']));

    screen.getByRole('region', { name: '1 selected' });
    clickButton('Delete selected');
    clickButton('Yes, delete');
    await waitFor(() => {
      expect(bulkDeleteAction).toHaveBeenCalledExactlyOnceWith({
        idList: ['b'],
        view: { kind: 'byDate' },
      });
    });
  });

  it('closes the action bar when it was the only one', () => {
    const { rerender } = renderRows();
    selectFirstRow();

    rerender(prepareRows(['b']));

    expect(screen.queryByRole('region')).toBeNull();
  });
});

describe('the limit of a selection', () => {
  it('is named when a page has more rows than one delete may hold', () => {
    renderRows([
      'a',
      'b',
      ...Array.from({ length: MAX_BULK_DELETE_IDS }, (_value, index) => `id-${String(index)}`),
    ]);
    selectFirstRow();

    clickButton('Select all');

    screen.getByRole('region', { name: `${String(MAX_BULK_DELETE_IDS)} selected` });
    expect(screen.getByRole('alert').textContent).toBe(`Up to ${String(MAX_BULK_DELETE_IDS)}.`);
  });
});

describe('a bulk delete that fails', () => {
  it('says how many rows failed and selects none of them again', async () => {
    deleteBothRows({
      status: 'success',
      deletedCount: 1,
      failedList: [{ id: 'b', reason: 'NOT_FOUND' }],
    });

    expect(await findAlertText()).toBe('Deleted 1, failed 1.');
    expect(getCheckedList()).toEqual(['false', 'false']);
  });

  it('stays open when no row could be deleted, and selects none of them again', async () => {
    deleteBothRows(TOTAL_FAILURE);

    expect(await findAlertText()).toBe('None of 2 could be deleted.');
    screen.getByText('Delete transactions?');
    expect(getCheckedList()).toEqual(['false', 'false']);
  });

  it('reads the list again when the dialog closes and no row could be deleted', async () => {
    deleteBothRows(TOTAL_FAILURE);
    await findAlertText();
    expect(refresh).not.toHaveBeenCalled();

    await closeDialog();

    expect(refresh).toHaveBeenCalledOnce();
  });

  it.each([
    ['the message of the code', 'UNKNOWN', 'Something went wrong.'],
    ['a link to sign-in', 'UNAUTHORIZED', 'The session is over. Sign in again.'],
  ] as const)('keeps the dialog and the selection with %s', async (_name, code, text) => {
    deleteBothRows({ status: 'error', code });

    expect(await findAlertText()).toBe(text);
    screen.getByText('Delete transactions?');
    expect(getCheckedList()).toEqual(['true', 'true']);
    await closeDialog();
    expect(refresh).not.toHaveBeenCalled();
  });

  it('ignores Escape while the delete runs, so that its result is shown', async () => {
    const answerTarget = new EventTarget();
    bulkDeleteAction.mockReturnValue(
      new Promise((resolve) => {
        answerTarget.addEventListener('answer', () => {
          resolve(TOTAL_FAILURE);
        });
      }),
    );
    renderRows();
    confirmDeleteOfBothRows();

    fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' });
    await act(async () => {
      answerTarget.dispatchEvent(new Event('answer'));
    });

    expect(screen.getByRole('alert').textContent).toBe('None of 2 could be deleted.');
    fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByText('Delete transactions?')).toBeNull();
    });
  });
});
