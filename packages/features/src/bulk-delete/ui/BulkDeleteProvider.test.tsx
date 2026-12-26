import type { RenderResult } from '@testing-library/react';
import type { ComponentProps, ReactElement } from 'react';

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';

import { MAX_BULK_DELETE_IDS } from '@supertool/config/src/api-limits/transaction-bulk';
import { prepareDeferred } from '@supertool/port-fakes/src/prepare-deferred';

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
const REQUEST_FAILURE: BulkDeleteResult = { status: 'error', code: 'UNKNOWN' };
const TOTAL_FAILURE_TEXT = 'None of 2 could be deleted.';
const REQUEST_FAILURE_TEXT = 'Something went wrong.';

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

const waitForConfirmButton = async ({ isDisabled }: { isDisabled: boolean }): Promise<void> => {
  await waitFor(() => {
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Yes, delete' }).disabled).toBe(
      isDisabled,
    );
  });
};

type AnswerRequest = (result: BulkDeleteResult) => Promise<void>;

const prepareHeldRequest = (): { promise: Promise<BulkDeleteResult>; answer: AnswerRequest } => {
  const { promise, resolve } = prepareDeferred<BulkDeleteResult>();
  const answer: AnswerRequest = async (result) => {
    await act(async () => {
      resolve(result);
      await promise;
    });
  };
  onTestFinished(async () => {
    await answer(REQUEST_FAILURE);
  });

  return { promise, answer };
};

const confirmAgainWithHeldRequest = async (
  firstResult: BulkDeleteResult,
  firstText: string,
): Promise<AnswerRequest> => {
  const { promise, answer } = prepareHeldRequest();
  bulkDeleteAction.mockResolvedValueOnce(firstResult).mockReturnValueOnce(promise);
  renderRows();
  confirmDeleteOfBothRows();
  expect(await findAlertText()).toBe(firstText);
  await waitForConfirmButton({ isDisabled: false });

  clickButton('Yes, delete');
  await waitForConfirmButton({ isDisabled: true });

  return answer;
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

describe('a bulk delete that is confirmed again after a failure', () => {
  it.each([
    ['no row could be deleted', TOTAL_FAILURE, TOTAL_FAILURE_TEXT],
    ['the request failed', REQUEST_FAILURE, REQUEST_FAILURE_TEXT],
  ] as const)(
    'removes the message that %s while the next request runs',
    async (_name, result, text) => {
      await confirmAgainWithHeldRequest(result, text);

      screen.getByRole('alertdialog');
      expect(screen.queryByRole('alert')).toBeNull();
    },
  );

  it.each([
    ['the same message again', REQUEST_FAILURE, REQUEST_FAILURE_TEXT],
    ['only the new message', TOTAL_FAILURE, TOTAL_FAILURE_TEXT],
  ] as const)('shows %s when the next request fails as well', async (_name, result, text) => {
    const answerNextRequest = await confirmAgainWithHeldRequest(
      REQUEST_FAILURE,
      REQUEST_FAILURE_TEXT,
    );
    expect(screen.queryByRole('alert')).toBeNull();

    await answerNextRequest(result);

    expect(screen.getAllByRole('alert').map(({ textContent }) => textContent)).toEqual([text]);
    screen.getByRole('alertdialog');
  });

  it('forgets the message when the dialog is opened again', async () => {
    deleteBothRows(REQUEST_FAILURE);
    await findAlertText();
    await closeDialog();

    clickButton('Delete selected');

    screen.getByRole('alertdialog');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('reads the list again on close when the rows were gone and the next request failed', async () => {
    const answerNextRequest = await confirmAgainWithHeldRequest(TOTAL_FAILURE, TOTAL_FAILURE_TEXT);
    await answerNextRequest(REQUEST_FAILURE);
    expect(await findAlertText()).toBe(REQUEST_FAILURE_TEXT);

    await closeDialog();

    expect(refresh).toHaveBeenCalledOnce();
  });
});
