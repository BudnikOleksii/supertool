import type { ComponentProps } from 'react';

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';

import { prepareDeferred } from '@supertool/port-fakes/src/prepare-deferred';

import type { DeleteTransactionAction } from '../api/create-delete-transaction-action';

import { TransactionRowActions } from './TransactionRowActions';

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: ({
    href,
    children,
    ...props
  }: Omit<ComponentProps<'a'>, 'href'> & {
    href: string | { pathname: string; query: Record<string, string> };
  }) => (
    <a
      {...props}
      href={
        typeof href === 'string'
          ? href
          : `${href.pathname}?${new URLSearchParams(href.query).toString()}`
      }
    >
      {children}
    </a>
  ),
}));

const MESSAGES = {
  transactionDelete: {
    actions: { copy: 'Duplicate', edit: 'Edit', delete: 'Delete' },
    dialog: {
      title: 'Delete transaction?',
      description: 'Delete the {amount} transaction from {date}?',
      confirm: 'Yes, delete',
      cancel: 'Cancel',
    },
    errors: { NOT_FOUND: 'It no longer exists.', UNKNOWN: 'Something went wrong.' },
  },
  session: { expired: 'The session is over. <link>Sign in</link> again.' },
};
const VIEW = {
  type: 'expense',
  categoryId: 'category-1',
  search: 'coffee',
  sortBy: 'amount',
  sortOrder: 'asc',
} as const;

const DELETE_INPUT = {
  id: 'transaction-1',
  period: '2025-02',
  isAllMonths: false,
  page: 2,
  locale: 'en',
  view: VIEW,
};

const LIST_QUERY =
  'period=2025-02&page=2&sortBy=amount&sortOrder=asc&type=expense&categoryId=category-1&search=coffee';

const deleteAction = vi.fn<DeleteTransactionAction>();

const renderActions = ({ isAllMonths = false } = {}): void => {
  render(
    <NextIntlClientProvider locale="en" messages={MESSAGES}>
      <TransactionRowActions
        deleteAction={deleteAction}
        id="transaction-1"
        period="2025-02"
        isAllMonths={isAllMonths}
        page={2}
        view={VIEW}
        formattedAmount="₴1,234.56"
        formattedDate="Feb 3, 2025"
      />
    </NextIntlClientProvider>,
  );
};

const openDialog = (): void => {
  fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
};

const confirmDelete = (): void => {
  fireEvent.click(screen.getByRole('button', { name: 'Yes, delete' }));
};

const waitForConfirmButton = async ({ isDisabled }: { isDisabled: boolean }): Promise<void> => {
  await waitFor(() => {
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Yes, delete' }).disabled).toBe(
      isDisabled,
    );
  });
};

const confirmUntilFailure = async (text: string): Promise<void> => {
  openDialog();
  confirmDelete();
  const alert = await screen.findByRole('alert');
  expect(alert.textContent).toBe(text);
  await waitForConfirmButton({ isDisabled: false });
};

type DeleteResult = Awaited<ReturnType<DeleteTransactionAction>>;

const NOT_FOUND_RESULT: DeleteResult = {
  status: 'error',
  code: 'NOT_FOUND',
  message: 'Raw message',
};

const prepareHeldRequest = (): {
  promise: Promise<DeleteResult>;
  answer: (result: DeleteResult) => Promise<void>;
} => {
  const { promise, resolve } = prepareDeferred<DeleteResult>();
  const answer = async (result: DeleteResult): Promise<void> => {
    await act(async () => {
      resolve(result);
      await promise;
    });
  };
  onTestFinished(async () => {
    await answer({ status: 'success' });
  });

  return { promise, answer };
};

const pressEscape = (): void => {
  fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' });
};

const waitUntilDialogIsClosed = async (): Promise<void> => {
  await waitFor(() => {
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });
};

const tryToCloseDuringRequest = async (request: Promise<DeleteResult>): Promise<void> => {
  deleteAction.mockReturnValueOnce(request);
  renderActions();
  openDialog();
  confirmDelete();
  await waitForConfirmButton({ isDisabled: true });

  pressEscape();
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
};

const cancelDialog = async (): Promise<void> => {
  const cancelButton = screen.getByRole<HTMLButtonElement>('button', { name: 'Cancel' });
  await waitFor(() => {
    expect(cancelButton.disabled).toBe(false);
  });

  fireEvent.click(cancelButton);
  await waitFor(() => {
    expect(screen.queryByText('Delete transaction?')).toBeNull();
  });
};

afterEach(() => {
  deleteAction.mockReset();
});

describe('TransactionRowActions', () => {
  it('links to the copy and the edit form, and hands them the place in the list', () => {
    renderActions();

    expect(screen.getByRole('link', { name: 'Duplicate' }).getAttribute('href')).toBe(
      `/transactions/new?copyFrom=transaction-1&${LIST_QUERY}`,
    );
    expect(screen.getByRole('link', { name: 'Edit' }).getAttribute('href')).toBe(
      `/transactions/transaction-1/edit?${LIST_QUERY}`,
    );
  });

  it('hands the forms the place in all months, with the month from before', () => {
    const formQuery = LIST_QUERY.replace('&page=2', '&allMonths=true&page=2');
    renderActions({ isAllMonths: true });

    expect(screen.getByRole('link', { name: 'Duplicate' }).getAttribute('href')).toBe(
      `/transactions/new?copyFrom=transaction-1&${formQuery}`,
    );
    expect(screen.getByRole('link', { name: 'Edit' }).getAttribute('href')).toBe(
      `/transactions/transaction-1/edit?${formQuery}`,
    );
  });

  it('asks with the amount and the date, and deletes nothing on cancel', async () => {
    renderActions();

    openDialog();
    screen.getByText('Delete the ₴1,234.56 transaction from Feb 3, 2025?');
    await cancelDialog();

    expect(deleteAction).not.toHaveBeenCalled();
  });

  it('hands the transaction and the view of the list to the action, then closes', async () => {
    deleteAction.mockResolvedValue({ status: 'success' });
    renderActions();

    openDialog();
    confirmDelete();

    await waitFor(() => {
      expect(screen.queryByText('Delete transaction?')).toBeNull();
    });
    expect(deleteAction).toHaveBeenCalledExactlyOnceWith(DELETE_INPUT);
  });

  it.each([
    ['the message of the code', 'NOT_FOUND', 'It no longer exists.'],
    ['a link to sign-in', 'UNAUTHORIZED', 'The session is over. Sign in again.'],
  ] as const)('keeps the dialog open with %s on an error', async (_name, code, text) => {
    deleteAction.mockResolvedValue({ status: 'error', code, message: 'Raw message' });
    renderActions();

    openDialog();
    confirmDelete();

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(text);
    screen.getByText('Delete transaction?');
  });

  it('forgets the error when the dialog is opened again', async () => {
    deleteAction.mockResolvedValue({
      status: 'error',
      code: 'NOT_FOUND',
      message: 'Raw message',
    });
    renderActions();

    openDialog();
    confirmDelete();
    await screen.findByRole('alert');
    await cancelDialog();
    openDialog();

    screen.getByText('Delete transaction?');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('removes the message of a failed request while the next request runs', async () => {
    const nextRequest = prepareHeldRequest();
    deleteAction
      .mockResolvedValueOnce({ status: 'error', code: 'NOT_FOUND', message: 'Raw message' })
      .mockReturnValueOnce(nextRequest.promise);
    renderActions();

    await confirmUntilFailure('It no longer exists.');
    confirmDelete();
    await waitForConfirmButton({ isDisabled: true });

    screen.getByText('Delete transaction?');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows only the message of the next request when that fails as well', async () => {
    deleteAction
      .mockResolvedValueOnce({ status: 'error', code: 'UNAUTHORIZED', message: 'Raw message' })
      .mockResolvedValueOnce({ status: 'error', code: 'NOT_FOUND', message: 'Raw message' });
    renderActions();

    await confirmUntilFailure('The session is over. Sign in again.');
    confirmDelete();
    await waitFor(() => {
      expect(screen.getAllByRole('alert').map(({ textContent }) => textContent)).toEqual([
        'It no longer exists.',
      ]);
    });
    await waitForConfirmButton({ isDisabled: false });
    screen.getByText('Delete transaction?');
  });

  it('shows the same message again when the next request fails for the same reason', async () => {
    const nextRequest = prepareHeldRequest();
    deleteAction.mockResolvedValueOnce(NOT_FOUND_RESULT).mockReturnValueOnce(nextRequest.promise);
    renderActions();
    await confirmUntilFailure('It no longer exists.');
    confirmDelete();
    await waitForConfirmButton({ isDisabled: true });
    expect(screen.queryByRole('alert')).toBeNull();

    await nextRequest.answer(NOT_FOUND_RESULT);

    expect(screen.getByRole('alert').textContent).toBe('It no longer exists.');
    screen.getByRole('alertdialog');
  });
});

describe('a delete without an answer', () => {
  it('keeps the dialog open with a message, and can be confirmed again', async () => {
    deleteAction
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce({ status: 'success' });
    renderActions();

    await confirmUntilFailure('Something went wrong.');
    screen.getByRole('alertdialog');
    confirmDelete();

    await waitUntilDialogIsClosed();
    expect(deleteAction.mock.calls).toEqual([[DELETE_INPUT], [DELETE_INPUT]]);
  });
});

describe('a delete that still runs', () => {
  it('ignores Escape and "Cancel", so that a failure is shown', async () => {
    const request = prepareHeldRequest();
    await tryToCloseDuringRequest(request.promise);
    screen.getByRole('alertdialog');

    await request.answer(NOT_FOUND_RESULT);

    expect(screen.getByRole('alert').textContent).toBe('It no longer exists.');
    pressEscape();
    await waitUntilDialogIsClosed();
  });

  it('ignores Escape and "Cancel", and closes when it succeeds', async () => {
    const request = prepareHeldRequest();
    await tryToCloseDuringRequest(request.promise);
    screen.getByRole('alertdialog');

    await request.answer({ status: 'success' });

    await waitUntilDialogIsClosed();
  });
});

const confirmWithFocus = async (): Promise<void> => {
  openDialog();
  await waitFor(() => {
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancel' }));
  });
  screen.getByRole('button', { name: 'Yes, delete' }).focus();
  confirmDelete();
  await waitForConfirmButton({ isDisabled: true });
};

describe('the focus after a delete that fails', () => {
  it.each<[string, () => Promise<DeleteResult>]>([
    ['an error', async () => NOT_FOUND_RESULT],
    ['no answer', async () => Promise.reject(new TypeError('Failed to fetch'))],
  ])('returns to the confirm button after %s', async (_name, settle) => {
    const { promise, resolve } = prepareDeferred<undefined>();
    deleteAction.mockReturnValueOnce(promise.then(settle));
    renderActions();
    await confirmWithFocus();
    act(() => {
      screen.getByRole('button', { name: 'Yes, delete' }).blur();
    });

    resolve(undefined);
    await screen.findByRole('alert');

    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Yes, delete' }));
    });
  });

  it('stays where the user moved it during the request', async () => {
    const request = prepareHeldRequest();
    deleteAction.mockReturnValueOnce(request.promise);
    renderActions();
    await confirmWithFocus();
    const dialog = screen.getByRole('alertdialog');
    act(() => {
      dialog.focus();
    });

    await request.answer(NOT_FOUND_RESULT);
    await waitForConfirmButton({ isDisabled: false });

    expect(document.activeElement).toBe(dialog);
  });
});
