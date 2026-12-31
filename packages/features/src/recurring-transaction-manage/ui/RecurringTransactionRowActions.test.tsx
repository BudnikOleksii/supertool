import type { ComponentProps } from 'react';

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';

import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { ErrorCatcher } from '@supertool/port-fakes/src/ErrorCatcher';
import { prepareDeferred } from '@supertool/port-fakes/src/prepare-deferred';

import type { DeleteRecurringTransactionAction } from '../api/create-delete-recurring-transaction-action';
import type { PauseRecurringTransactionAction } from '../api/create-pause-recurring-transaction-action';
import type { ResumeRecurringTransactionAction } from '../api/create-resume-recurring-transaction-action';

import { RecurringTransactionRowActions } from './RecurringTransactionRowActions';
import { TestMessages } from './test-support/TestMessages';

vi.mock('@supertool/lib/src/i18n-navigation/navigation', async () => {
  const { TestLink } = await import('./test-support/TestLink');

  return { Link: TestLink };
});

type Props = ComponentProps<typeof RecurringTransactionRowActions>;

const pauseAction = vi.fn<PauseRecurringTransactionAction>();
const resumeAction = vi.fn<ResumeRecurringTransactionAction>();
const deleteAction = vi.fn<DeleteRecurringTransactionAction>();

const INPUT = { id: 'rule-1', status: 'active', page: 2, locale: 'en' };
const DIALOG_TEXT = '$1,234.56, repeats every 2 weeks. Created transactions stay.';
const EXPIRED_TEXT = 'The session is over. Sign in again.';
const NOT_FOUND_TEXT = 'It no longer exists.';
const NOT_FOUND_RESULT: ActionState = { status: 'error', code: 'NOT_FOUND', message: 'Raw' };
const UNKNOWN_TEXT = 'Something went wrong.';
const CONNECTION_ERROR = new TypeError('Failed to fetch');
const REDIRECT_DIGEST = 'NEXT_REDIRECT;replace;/transactions/recurring;307;';
const STATUS_CHANGE_LIST = [
  { name: 'Pause', status: 'active', action: pauseAction },
  { name: 'Resume', status: 'paused', action: resumeAction },
] as const;

const prepareActions = (status: Props['status']) => (
  <RecurringTransactionRowActions
    pauseAction={pauseAction}
    resumeAction={resumeAction}
    deleteAction={deleteAction}
    id="rule-1"
    status={status}
    listStatus="active"
    page={2}
    formattedAmount="$1,234.56"
    formattedInterval="every 2 weeks"
  />
);

const renderActions = (status: Props['status'] = 'active') =>
  render(prepareActions(status), { wrapper: TestMessages });

const getButton = (name: string): HTMLButtonElement =>
  screen.getByRole<HTMLButtonElement>('button', { name });

const press = (name: string): void => {
  fireEvent.click(getButton(name));
};

const prepareRedirectError = (): Error =>
  Object.assign(new Error('NEXT_REDIRECT'), { digest: REDIRECT_DIGEST });

const renderInsideErrorCatcher = (status: Props['status']): void => {
  const reportError = vi.spyOn(console, 'error').mockReturnValue(undefined);
  onTestFinished(() => {
    reportError.mockRestore();
  });
  render(<ErrorCatcher>{prepareActions(status)}</ErrorCatcher>, { wrapper: TestMessages });
};

const waitForButton = async (name: string, isDisabled: boolean): Promise<void> => {
  await waitFor(() => {
    expect(getButton(name).disabled).toBe(isDisabled);
  });
};

const prepareHeldRequest = () => {
  const { promise, resolve } = prepareDeferred<ActionState>();
  const answer = async (result: ActionState): Promise<void> => {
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

const confirmDelete = (): void => {
  press('Delete');
  press('Yes, delete');
};

const failDelete = async (): Promise<void> => {
  deleteAction.mockResolvedValueOnce(NOT_FOUND_RESULT);
  renderActions();
  confirmDelete();
  await screen.findByText(NOT_FOUND_TEXT);
  await waitForButton('Yes, delete', false);
};

afterEach(() => {
  vi.resetAllMocks();
});

describe('RecurringTransactionRowActions', () => {
  it.each([
    ['active', ['Pause', 'Delete']],
    ['paused', ['Resume', 'Delete']],
    ['finished', ['Delete']],
  ] as const)('offers for the status %s the buttons %s', (status, nameList) => {
    renderActions(status);

    expect(
      screen.getAllByRole('button').map((button) => button.getAttribute('aria-label')),
    ).toEqual(nameList);
  });
});

describe.each(STATUS_CHANGE_LIST)('the button "$name"', ({ name, status, action }) => {
  it('hands the rule and the place in the list to its action, and waits for the answer', async () => {
    const request = prepareHeldRequest();
    action.mockReturnValueOnce(request.promise);
    renderActions(status);

    press(name);
    await waitForButton(name, true);
    await request.answer({ status: 'success' });

    await waitForButton(name, false);
    expect(action).toHaveBeenCalledExactlyOnceWith(INPUT);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it.each([
    ['NOT_FOUND', NOT_FOUND_TEXT],
    ['CONFLICT', 'It is already finished.'],
    ['UNKNOWN', 'Something went wrong.'],
    ['UNAUTHORIZED', EXPIRED_TEXT],
  ] as const)('shows the reason %s and can be pressed again', async (code, text) => {
    action.mockResolvedValue({ status: 'error', code });
    renderActions(status);

    press(name);

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(text);
    await waitForButton(name, false);
    expect(screen.queryAllByRole('link', { name: 'Sign in' })).toHaveLength(
      Number(code === 'UNAUTHORIZED'),
    );
  });

  it('removes the old message before the next answer comes', async () => {
    const nextRequest = prepareHeldRequest();
    action.mockResolvedValueOnce(NOT_FOUND_RESULT).mockReturnValueOnce(nextRequest.promise);
    renderActions(status);
    press(name);
    await screen.findByRole('alert');
    await waitForButton(name, false);

    press(name);
    await waitForButton(name, true);

    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('keeps its row and shows a message when the request gets no answer', async () => {
    action.mockRejectedValueOnce(CONNECTION_ERROR);
    renderActions(status);

    press(name);

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(UNKNOWN_TEXT);
    await waitForButton(name, false);
  });

  it('calls its action again after a request without an answer', async () => {
    const nextRequest = prepareHeldRequest();
    action.mockRejectedValueOnce(CONNECTION_ERROR).mockReturnValueOnce(nextRequest.promise);
    renderActions(status);
    press(name);
    await screen.findByRole('alert');
    await waitForButton(name, false);

    press(name);
    await waitForButton(name, true);

    expect(screen.queryByRole('alert')).toBeNull();
    expect(action.mock.calls).toEqual([[INPUT], [INPUT]]);
  });

  it('lets a redirect of its action through', async () => {
    action.mockRejectedValue(prepareRedirectError());
    renderInsideErrorCatcher(status);

    press(name);

    await screen.findByText(REDIRECT_DIGEST);
  });
});

const pauseWithFocus = async (result: ActionState): Promise<void> => {
  const request = prepareHeldRequest();
  pauseAction.mockReturnValueOnce(request.promise);
  const { rerender } = renderActions();
  getButton('Pause').focus();
  press('Pause');
  await waitForButton('Pause', true);
  getButton('Pause').blur();
  await request.answer(result);
  rerender(prepareActions(result.status === 'success' ? 'paused' : 'active'));
};

describe('the focus after a pause', () => {
  it.each([
    ['"Resume" after a success', 'Resume', { status: 'success' }],
    ['"Pause" after a failure', 'Pause', NOT_FOUND_RESULT],
  ] as const)('returns to %s', async (_name, name, result) => {
    await pauseWithFocus(result);

    await waitFor(() => {
      expect(document.activeElement).toBe(getButton(name));
    });
  });

  it('is not taken by a row that only appears', () => {
    renderActions();

    expect(document.activeElement).toBe(document.body);
  });

  it('stays where the user moved it while the request ran', async () => {
    const request = prepareHeldRequest();
    pauseAction.mockReturnValueOnce(request.promise);
    renderActions();
    press('Pause');
    await waitForButton('Pause', true);
    getButton('Delete').focus();

    await request.answer({ status: 'success' });
    await waitForButton('Pause', false);

    expect(document.activeElement).toBe(getButton('Delete'));
  });
});

const tryToCloseDuringRequest = async (request: Promise<ActionState>): Promise<void> => {
  deleteAction.mockReturnValueOnce(request);
  renderActions();
  confirmDelete();
  await waitForButton('Yes, delete', true);
  expect(getButton('Cancel').disabled).toBe(true);
  pressEscape();
  press('Cancel');
};

describe('the confirmation of a delete', () => {
  it('names the amount and the interval, and deletes nothing on "Cancel"', async () => {
    renderActions();

    press('Delete');
    screen.getByText(DIALOG_TEXT);
    press('Cancel');

    await waitUntilDialogIsClosed();
    expect(deleteAction).not.toHaveBeenCalled();
  });

  it('hands the rule and the place in the list to the action, then closes', async () => {
    deleteAction.mockResolvedValue({ status: 'success' });
    renderActions();

    confirmDelete();

    await waitUntilDialogIsClosed();
    expect(deleteAction).toHaveBeenCalledExactlyOnceWith(INPUT);
  });

  it('ignores Escape and "Cancel" while the delete runs', async () => {
    const request = prepareHeldRequest();

    await tryToCloseDuringRequest(request.promise);

    screen.getByRole('alertdialog');
    await request.answer(NOT_FOUND_RESULT);

    expect(screen.getByRole('alert').textContent).toBe(NOT_FOUND_TEXT);
    pressEscape();
    await waitUntilDialogIsClosed();
  });
});

describe('a delete that fails', () => {
  it.each([
    ['NOT_FOUND', NOT_FOUND_TEXT],
    ['UNKNOWN', 'Something went wrong.'],
    ['UNAUTHORIZED', EXPIRED_TEXT],
  ] as const)('keeps the dialog open with the reason %s', async (code, text) => {
    deleteAction.mockResolvedValue({ status: 'error', code });
    renderActions();

    confirmDelete();

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(text);
    screen.getByText(DIALOG_TEXT);
    expect(screen.queryAllByRole('link', { name: 'Sign in' })).toHaveLength(
      Number(code === 'UNAUTHORIZED'),
    );
  });

  it('gives the focus back to its button', async () => {
    const request = prepareHeldRequest();
    deleteAction.mockReturnValueOnce(request.promise);
    renderActions();
    confirmDelete();
    await waitForButton('Yes, delete', true);
    act(() => {
      (document.activeElement as HTMLElement).blur();
    });

    await request.answer(NOT_FOUND_RESULT);

    await waitFor(() => {
      expect(document.activeElement).toBe(getButton('Yes, delete'));
    });
  });

  it('loses its message on the next confirm, before the answer', async () => {
    const nextRequest = prepareHeldRequest();
    await failDelete();
    deleteAction.mockReturnValueOnce(nextRequest.promise);

    press('Yes, delete');
    await waitForButton('Yes, delete', true);

    screen.getByText(DIALOG_TEXT);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('loses its message when the dialog is opened again', async () => {
    await failDelete();
    press('Cancel');
    await waitUntilDialogIsClosed();

    press('Delete');

    screen.getByText(DIALOG_TEXT);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('a delete whose action rejects', () => {
  it('keeps the dialog open with a message without an answer, and works again', async () => {
    deleteAction
      .mockRejectedValueOnce(CONNECTION_ERROR)
      .mockResolvedValueOnce({ status: 'success' });
    renderActions();

    confirmDelete();
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(UNKNOWN_TEXT);
    screen.getByText(DIALOG_TEXT);
    await waitForButton('Yes, delete', false);

    press('Yes, delete');
    await waitUntilDialogIsClosed();
    expect(deleteAction.mock.calls).toEqual([[INPUT], [INPUT]]);
  });

  it('lets a redirect through', async () => {
    deleteAction.mockRejectedValue(prepareRedirectError());
    renderInsideErrorCatcher('active');

    confirmDelete();

    await screen.findByText(REDIRECT_DIGEST);
  });
});
