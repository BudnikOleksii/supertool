import type { RenderResult } from '@testing-library/react';
import type { ComponentProps, ReactElement } from 'react';

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';

import { MAX_BULK_DELETE_IDS } from '@supertool/config/src/api-limits/transaction-bulk';
import { ErrorCatcher } from '@supertool/port-fakes/src/ErrorCatcher';
import { prepareDeferred } from '@supertool/port-fakes/src/prepare-deferred';

import type { BulkDeleteTransactionsAction } from '../api/create-bulk-delete-transactions-action';
import type { BulkDeleteResult, BulkDeleteView } from '../model/bulk-delete-result';

import { BulkDeleteNotice } from './BulkDeleteNotice';
import { BulkDeleteProvider } from './BulkDeleteProvider';
import { TransactionSelectCheckbox } from './TransactionSelectCheckbox';

const { refresh, replace, searchParams } = vi.hoisted(() => ({
  refresh: vi.fn(),
  replace: vi.fn(),
  searchParams: { value: '' },
}));

vi.mock('next/navigation', async (importOriginal) => {
  const { unstable_rethrow } = await importOriginal<{
    unstable_rethrow: (error: unknown) => void;
  }>();

  return {
    unstable_rethrow,
    useSearchParams: () => new URLSearchParams(searchParams.value),
  };
});

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: ({ children, ...props }: ComponentProps<'a'>) => <a {...props}>{children}</a>,
  usePathname: () => '/transactions',
  useRouter: () => ({ refresh, replace }),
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
const CURRENT_PAGE = 4;
const VIEW: BulkDeleteView = {
  kind: 'byDate',
  period: '2025-02',
  isAllMonths: false,
  type: 'expense',
  page: CURRENT_PAGE,
  locale: 'en',
};
const SUCCESS: BulkDeleteResult = {
  status: 'success',
  deletedCount: 2,
  failedList: [],
  page: CURRENT_PAGE,
};
const PARTIAL: BulkDeleteResult = {
  status: 'success',
  deletedCount: 1,
  failedList: [{ id: 'b', reason: 'NOT_FOUND' }],
  page: CURRENT_PAGE,
};
const TOTAL_FAILURE: BulkDeleteResult = {
  status: 'success',
  deletedCount: 0,
  failedList: [
    { id: 'a', reason: 'NOT_FOUND' },
    { id: 'b', reason: 'NOT_FOUND' },
  ],
  page: CURRENT_PAGE,
};
const REQUEST_FAILURE: BulkDeleteResult = { status: 'error', code: 'UNKNOWN' };
const CONNECTION_ERROR = new TypeError('Failed to fetch');
const REDIRECT_DIGEST = 'NEXT_REDIRECT;replace;/sign-in;307;';
const PARTIAL_TEXT = 'Deleted 1, failed 1.';
const TOTAL_FAILURE_TEXT = 'None of 2 could be deleted.';
const REQUEST_FAILURE_TEXT = 'Something went wrong.';

const scrollIntoView = vi.fn();
const bulkDeleteAction = vi.fn<BulkDeleteTransactionsAction>();

const prepareList = (content: ReactElement): ReactElement => (
  <NextIntlClientProvider locale="en" messages={MESSAGES}>
    <BulkDeleteNotice itemKind="transaction">{content}</BulkDeleteNotice>
  </NextIntlClientProvider>
);

const prepareRows = (visibleIdList: string[]): ReactElement =>
  prepareList(
    <BulkDeleteProvider
      bulkDeleteAction={bulkDeleteAction}
      visibleIdList={visibleIdList}
      view={VIEW}
    >
      <TransactionSelectCheckbox id="a" />
      <TransactionSelectCheckbox id="b" />
    </BulkDeleteProvider>,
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

const deleteBothRows = (result: BulkDeleteResult): RenderResult => {
  bulkDeleteAction.mockResolvedValue(result);
  const view = renderRows();
  confirmDeleteOfBothRows();

  return view;
};

const waitForClosedDialog = async (): Promise<void> => {
  await waitFor(() => {
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });
};

const waitForEnabledRows = async (): Promise<void> => {
  await waitFor(() => {
    screen.getAllByRole<HTMLButtonElement>('checkbox').forEach((checkbox) => {
      expect(checkbox.disabled).toBe(false);
    });
  });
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

beforeEach(() => {
  HTMLElement.prototype.scrollIntoView = scrollIntoView;
  searchParams.value = 'period=2025-02&type=expense&page=4';
});

afterEach(() => {
  vi.resetAllMocks();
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
    deleteBothRows(SUCCESS);

    await waitFor(() => {
      expect(screen.queryByText('Delete transactions?')).toBeNull();
    });
    expect(bulkDeleteAction).toHaveBeenCalledExactlyOnceWith({
      idList: ['a', 'b'],
      view: VIEW,
    });
    expect(screen.queryByRole('region')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('a selected row that leaves the list', () => {
  it('leaves the selection and the next delete too', async () => {
    bulkDeleteAction.mockResolvedValue({ ...SUCCESS, deletedCount: 1 });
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
        view: VIEW,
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
    deleteBothRows(PARTIAL);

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

describe('the message about a part that was not deleted', () => {
  it('is in view after the dialog has closed', async () => {
    deleteBothRows(PARTIAL);

    await waitForClosedDialog();
    expect(await findAlertText()).toBe(PARTIAL_TEXT);
    expect(scrollIntoView).toHaveBeenCalledExactlyOnceWith({ block: 'nearest' });
    expect(replace).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
  });

  it('stays when the rows leave the page', async () => {
    const { rerender } = deleteBothRows(PARTIAL);
    await waitForClosedDialog();
    await waitForEnabledRows();

    rerender(prepareList(<p>No transactions</p>));

    screen.getByText('No transactions');
    expect(screen.getByRole('alert').textContent).toBe(PARTIAL_TEXT);
  });

  it.each(['Delete selected', 'Clear'])('goes away on "%s"', async (name) => {
    deleteBothRows(PARTIAL);
    await waitForClosedDialog();
    await waitForEnabledRows();
    selectFirstRow();
    expect(screen.getByRole('alert').textContent).toBe(PARTIAL_TEXT);

    clickButton(name);

    expect(screen.queryByRole('alert', { hidden: true })).toBeNull();
  });
});

describe('the page after a bulk delete', () => {
  it.each([
    {
      name: 'an earlier page',
      page: 3,
      query: { period: '2025-02', type: 'expense', page: '3' },
    },
    {
      name: 'the first page without its number',
      page: 1,
      query: { period: '2025-02', type: 'expense' },
    },
  ])('is $name in the address, with the filter, and is read again', async ({ page, query }) => {
    deleteBothRows({ ...PARTIAL, page });

    expect(await findAlertText()).toBe(PARTIAL_TEXT);
    expect(replace).toHaveBeenCalledExactlyOnceWith({ pathname: '/transactions', query });
    expect(refresh).toHaveBeenCalledOnce();
    expect(replace).toHaveBeenCalledBefore(refresh);
  });

  it('is the page before of all months, with the month and the filter', async () => {
    searchParams.value = 'period=2025-02&allMonths=true&type=expense&page=4';
    deleteBothRows({ ...SUCCESS, page: 3 });

    await waitForClosedDialog();
    expect(replace).toHaveBeenCalledExactlyOnceWith({
      pathname: '/transactions',
      query: { period: '2025-02', allMonths: 'true', type: 'expense', page: '3' },
    });
  });
});

describe('a bulk delete whose action rejects', () => {
  it('keeps the page, the dialog and the selection without an answer', async () => {
    bulkDeleteAction.mockRejectedValueOnce(CONNECTION_ERROR);
    renderRows();
    confirmDeleteOfBothRows();

    expect(await findAlertText()).toBe(REQUEST_FAILURE_TEXT);
    screen.getByRole('alertdialog');
    expect(getCheckedList()).toEqual(['true', 'true']);
    expect(replace).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
  });

  it('deletes the same rows when it is confirmed again', async () => {
    const input = { idList: ['a', 'b'], view: VIEW };
    bulkDeleteAction.mockRejectedValueOnce(CONNECTION_ERROR).mockResolvedValueOnce(SUCCESS);
    renderRows();
    confirmDeleteOfBothRows();
    await findAlertText();
    await waitForConfirmButton({ isDisabled: false });

    clickButton('Yes, delete');

    await waitForClosedDialog();
    expect(bulkDeleteAction.mock.calls).toEqual([[input], [input]]);
  });

  it('lets a redirect of the action through', async () => {
    const reportError = vi.spyOn(console, 'error').mockReturnValue(undefined);
    onTestFinished(() => {
      reportError.mockRestore();
    });
    bulkDeleteAction.mockRejectedValue(
      Object.assign(new Error('NEXT_REDIRECT'), { digest: REDIRECT_DIGEST }),
    );
    render(<ErrorCatcher>{prepareRows(['a', 'b'])}</ErrorCatcher>);

    confirmDeleteOfBothRows();

    await screen.findByText(REDIRECT_DIGEST);
  });
});

const confirmWithFocus = async (): Promise<void> => {
  screen.getAllByRole('checkbox').forEach((checkbox) => {
    fireEvent.click(checkbox);
  });
  clickButton('Delete selected');
  await waitFor(() => {
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancel' }));
  });
  screen.getByRole('button', { name: 'Yes, delete' }).focus();
  clickButton('Yes, delete');
  await waitForConfirmButton({ isDisabled: true });
};

describe('the focus after a bulk delete that fails', () => {
  it.each<[string, () => Promise<BulkDeleteResult>]>([
    ['an error', async () => REQUEST_FAILURE],
    ['no row deleted', async () => TOTAL_FAILURE],
    ['no answer', async () => Promise.reject(CONNECTION_ERROR)],
  ])('returns to the confirm button after %s', async (_name, settle) => {
    const { promise, resolve } = prepareDeferred<undefined>();
    bulkDeleteAction.mockReturnValueOnce(promise.then(settle));
    renderRows();
    await confirmWithFocus();
    act(() => {
      screen.getByRole('button', { name: 'Yes, delete' }).blur();
    });

    resolve(undefined);
    await findAlertText();

    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Yes, delete' }));
    });
  });

  it('stays where the user moved it during the request', async () => {
    const { promise, answer } = prepareHeldRequest();
    bulkDeleteAction.mockReturnValueOnce(promise);
    renderRows();
    await confirmWithFocus();
    const dialog = screen.getByRole('alertdialog');
    act(() => {
      dialog.focus();
    });

    await answer(REQUEST_FAILURE);
    await waitForConfirmButton({ isDisabled: false });

    expect(document.activeElement).toBe(dialog);
  });
});
