import type { ComponentProps, ReactElement } from 'react';

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';

import { MAX_BULK_DELETE_IDS } from '@supertool/config/src/api-limits/transaction-bulk';
import { prepareDeferred } from '@supertool/port-fakes/src/prepare-deferred';

import type { BulkDeleteRecurringTransactionsAction } from '../api/create-bulk-delete-recurring-transactions-action';
import type { BulkDeleteResult } from '../model/bulk-delete-result';

import { BulkDeleteNotice } from './BulkDeleteNotice';
import { RecurringBulkDeleteProvider } from './RecurringBulkDeleteProvider';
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
  usePathname: () => '/transactions/recurring',
  useRouter: () => ({ refresh, replace }),
}));

const MESSAGES = {
  bulkDelete: {
    selectedCount: '{count} selected',
    selectAllVisible: 'Select all',
    deselectAllVisible: 'Deselect all',
    clearSelection: 'Clear',
    deleteSelected: 'Delete selected',
    confirm: 'Yes, delete',
    cancel: 'Cancel',
    recurring: {
      selectRow: 'Select rule',
      confirmTitle: 'Delete rules?',
      confirmBody: 'Delete {count} rules?',
      partial: 'Deleted {deleted} rules, gone {failed}.',
      totalFailure: 'None of {failed} rules was there.',
      overCap: 'Up to {cap} rules.',
    },
    errors: { UNKNOWN: 'Something went wrong.' },
  },
  session: { expired: 'The session is over. <link>Sign in</link> again.' },
};

const CURRENT_PAGE = 4;
const PARTIAL_TEXT = 'Deleted 1 rules, gone 1.';
const TOTAL_FAILURE_TEXT = 'None of 2 rules was there.';
const REQUEST_FAILURE_TEXT = 'Something went wrong.';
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

const scrollIntoView = vi.fn();
const bulkDeleteAction = vi.fn<BulkDeleteRecurringTransactionsAction>();

const prepareRows = (visibleIdList: string[]): ReactElement => (
  <RecurringBulkDeleteProvider
    bulkDeleteAction={bulkDeleteAction}
    visibleIdList={visibleIdList}
    status="active"
    page={CURRENT_PAGE}
  >
    <TransactionSelectCheckbox id="a" />
    <TransactionSelectCheckbox id="b" />
  </RecurringBulkDeleteProvider>
);

const prepareList = (content: ReactElement): ReactElement => (
  <NextIntlClientProvider locale="en" messages={MESSAGES}>
    <BulkDeleteNotice itemKind="recurringTransaction">{content}</BulkDeleteNotice>
  </NextIntlClientProvider>
);

const renderRows = (visibleIdList = ['a', 'b']) => render(prepareList(prepareRows(visibleIdList)));

const clickButton = (name: string): void => {
  fireEvent.click(screen.getByRole('button', { name }));
};

const selectBothRows = (): void => {
  screen.getAllByRole('checkbox', { name: 'Select rule' }).forEach((checkbox) => {
    fireEvent.click(checkbox);
  });
};

const selectFirstRow = (): void => {
  const [firstRow] = screen.getAllByRole('checkbox');
  fireEvent.click(firstRow as HTMLElement);
};

const confirmDeleteOfBothRows = (): void => {
  selectBothRows();
  clickButton('Delete selected');
  clickButton('Yes, delete');
};

const deleteBothRows = (result: BulkDeleteResult) => {
  bulkDeleteAction.mockResolvedValue(result);
  const view = renderRows();
  confirmDeleteOfBothRows();

  return view;
};

const getCheckedList = (): (string | null)[] =>
  screen
    .getAllByRole('checkbox', { name: 'Select rule', hidden: true })
    .map((checkbox) => checkbox.getAttribute('aria-checked'));

const findAlertText = async (): Promise<string | null> => {
  const alert = await screen.findByRole('alert');

  return alert.textContent;
};

const waitForClosedDialog = async (): Promise<void> => {
  await waitFor(() => {
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });
};

const waitForEnabledRows = async (): Promise<void> => {
  await waitFor(() => {
    screen
      .getAllByRole<HTMLButtonElement>('checkbox', { name: 'Select rule' })
      .forEach((checkbox) => {
        expect(checkbox.disabled).toBe(false);
      });
  });
};

const closeDialog = async (): Promise<void> => {
  await waitFor(() => {
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Cancel' }).disabled).toBe(false);
  });
  clickButton('Cancel');
  await waitForClosedDialog();
};

const holdNextRequest = () => {
  const { promise, resolve } = prepareDeferred<BulkDeleteResult>();
  const answer = async (result: BulkDeleteResult): Promise<void> => {
    await act(async () => {
      resolve(result);
      await promise;
    });
  };
  bulkDeleteAction.mockReturnValueOnce(promise);
  onTestFinished(async () => {
    await answer(REQUEST_FAILURE);
  });

  return answer;
};

beforeEach(() => {
  HTMLElement.prototype.scrollIntoView = scrollIntoView;
  searchParams.value = 'status=active&page=4';
});

afterEach(() => {
  vi.resetAllMocks();
});

describe('the selection of recurring transactions', () => {
  it('shows the bar with the number until the selection is cleared', () => {
    renderRows();
    expect(screen.queryByRole('region')).toBeNull();

    selectBothRows();
    screen.getByRole('region', { name: '2 selected' });

    clickButton('Clear');
    expect(screen.queryByRole('region')).toBeNull();
    expect(getCheckedList()).toEqual(['false', 'false']);
  });

  it('selects and deselects every row of the page', () => {
    renderRows();
    selectFirstRow();

    clickButton('Select all');
    expect(getCheckedList()).toEqual(['true', 'true']);

    clickButton('Deselect all');
    expect(getCheckedList()).toEqual(['false', 'false']);
  });

  it('forgets a rule that leaves the list, also for the delete', async () => {
    bulkDeleteAction.mockResolvedValue(SUCCESS);
    const { rerender } = renderRows();
    selectBothRows();

    rerender(prepareList(prepareRows(['b'])));

    screen.getByRole('region', { name: '1 selected' });
    clickButton('Delete selected');
    clickButton('Yes, delete');
    await waitForClosedDialog();
    expect(bulkDeleteAction).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ idList: ['b'] }),
    );
  });

  it('stops at the limit and names it', () => {
    const idList = Array.from({ length: MAX_BULK_DELETE_IDS }, (_id, index) => `id-${index}`);
    renderRows(['a', ...idList]);
    selectFirstRow();

    clickButton('Select all');

    screen.getByRole('region', { name: `${MAX_BULK_DELETE_IDS} selected` });
    expect(screen.getByRole('alert').textContent).toBe(`Up to ${MAX_BULK_DELETE_IDS} rules.`);
    clickButton('Clear');
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('the confirmation of the bulk delete of recurring transactions', () => {
  it('names the number of rules, and "Cancel" keeps them and the selection', async () => {
    renderRows();
    selectBothRows();

    clickButton('Delete selected');
    screen.getByRole('alertdialog', { name: 'Delete rules?' });
    screen.getByText('Delete 2 rules?');
    await closeDialog();

    expect(bulkDeleteAction).not.toHaveBeenCalled();
    expect(getCheckedList()).toEqual(['true', 'true']);
  });

  it('hands the rules and the place in the list to the action and selects nothing', async () => {
    deleteBothRows(SUCCESS);

    await waitForClosedDialog();
    expect(bulkDeleteAction).toHaveBeenCalledExactlyOnceWith({
      idList: ['a', 'b'],
      view: { status: 'active', page: CURRENT_PAGE, locale: 'en' },
    });
    expect(getCheckedList()).toEqual(['false', 'false']);
    expect(screen.queryByRole('region')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(replace).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe('the page after the bulk delete of recurring transactions', () => {
  it.each([
    { name: 'an earlier page', page: 3, query: { status: 'active', page: '3' } },
    { name: 'the first page without its number', page: 1, query: { status: 'active' } },
  ])('is $name in the address, with the filter, and is read again', async ({ page, query }) => {
    deleteBothRows({ ...SUCCESS, page });

    await waitForClosedDialog();
    expect(replace).toHaveBeenCalledExactlyOnceWith({
      pathname: '/transactions/recurring',
      query,
    });
    expect(refresh).toHaveBeenCalledOnce();
    expect(replace).toHaveBeenCalledBefore(refresh);
  });
});

describe('a bulk delete of which some rules no longer exist', () => {
  it('closes the dialog, selects nothing and shows both numbers in view', async () => {
    deleteBothRows(PARTIAL);

    await waitForClosedDialog();
    expect(await findAlertText()).toBe(PARTIAL_TEXT);
    expect(getCheckedList()).toEqual(['false', 'false']);
    expect(scrollIntoView).toHaveBeenCalledExactlyOnceWith({ block: 'nearest' });
  });

  it('keeps the message when the rows leave the page', async () => {
    const { rerender } = deleteBothRows(PARTIAL);
    await waitForClosedDialog();
    await waitForEnabledRows();

    rerender(prepareList(<p>No rules</p>));

    screen.getByText('No rules');
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.getByRole('alert').textContent).toBe(PARTIAL_TEXT);
  });

  it.each(['Delete selected', 'Clear'])('takes the message away on "%s"', async (name) => {
    deleteBothRows(PARTIAL);
    await waitForClosedDialog();
    await waitForEnabledRows();
    selectBothRows();
    expect(screen.getByRole('alert').textContent).toBe(PARTIAL_TEXT);

    clickButton(name);

    expect(screen.queryByRole('alert', { hidden: true })).toBeNull();
  });
});

describe('a bulk delete of which no rule exists', () => {
  it('stays open, selects nothing and reads the list again on close', async () => {
    deleteBothRows(TOTAL_FAILURE);

    expect(await findAlertText()).toBe(TOTAL_FAILURE_TEXT);
    screen.getByRole('alertdialog');
    expect(getCheckedList()).toEqual(['false', 'false']);
    expect(refresh).not.toHaveBeenCalled();

    await closeDialog();

    expect(refresh).toHaveBeenCalledOnce();
    expect(replace).not.toHaveBeenCalled();
  });
});

describe('the dialog of a bulk delete that runs or fails', () => {
  it('stays open on Escape and "Cancel" while the delete runs', async () => {
    const answer = holdNextRequest();
    renderRows();
    confirmDeleteOfBothRows();

    fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' });
    clickButton('Cancel');
    screen.getByRole('alertdialog');

    await answer(SUCCESS);
    await waitForClosedDialog();
  });

  it.each([
    ['its text', 'UNKNOWN', REQUEST_FAILURE_TEXT],
    ['a link to sign-in', 'UNAUTHORIZED', 'The session is over. Sign in again.'],
  ] as const)('shows an error with %s and keeps the selection', async (_name, code, text) => {
    deleteBothRows({ status: 'error', code });

    expect(await findAlertText()).toBe(text);
    expect(screen.queryAllByRole('link').map((link) => link.textContent)).toEqual(
      code === 'UNAUTHORIZED' ? ['Sign in'] : [],
    );
    screen.getByRole('alertdialog');
    expect(getCheckedList()).toEqual(['true', 'true']);
    await closeDialog();
    expect(refresh).not.toHaveBeenCalled();
  });

  it('stays open with a message and the selection when the request gets no answer', async () => {
    bulkDeleteAction.mockRejectedValue(new TypeError('Failed to fetch'));
    renderRows();
    confirmDeleteOfBothRows();

    expect(await findAlertText()).toBe(REQUEST_FAILURE_TEXT);
    screen.getByRole('alertdialog');
    expect(getCheckedList()).toEqual(['true', 'true']);
    expect(replace).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
  });

  it('forgets the error on the next confirm, before the answer', async () => {
    deleteBothRows(REQUEST_FAILURE);
    await findAlertText();
    const answer = holdNextRequest();

    await waitFor(() => {
      clickButton('Yes, delete');
      expect(screen.queryByRole('alert')).toBeNull();
    });

    screen.getByRole('alertdialog');
    await answer(REQUEST_FAILURE);
    expect(await findAlertText()).toBe(REQUEST_FAILURE_TEXT);
  });

  it('forgets the error when it is opened again', async () => {
    deleteBothRows(REQUEST_FAILURE);
    await findAlertText();
    await closeDialog();

    clickButton('Delete selected');

    screen.getByRole('alertdialog');
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

const waitForConfirmButton = async ({ isDisabled }: { isDisabled: boolean }): Promise<void> => {
  await waitFor(() => {
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Yes, delete' }).disabled).toBe(
      isDisabled,
    );
  });
};

const confirmWithFocus = async (): Promise<void> => {
  selectBothRows();
  clickButton('Delete selected');
  await waitFor(() => {
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancel' }));
  });
  screen.getByRole('button', { name: 'Yes, delete' }).focus();
  clickButton('Yes, delete');
  await waitForConfirmButton({ isDisabled: true });
};

describe('the focus after a bulk delete of recurring transactions that fails', () => {
  it.each<[string, () => Promise<BulkDeleteResult>]>([
    ['an error', async () => REQUEST_FAILURE],
    ['no rule deleted', async () => TOTAL_FAILURE],
    ['no answer', async () => Promise.reject(new TypeError('Failed to fetch'))],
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
    const answer = holdNextRequest();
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
