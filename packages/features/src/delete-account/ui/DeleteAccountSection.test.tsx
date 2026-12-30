import type { RenderResult } from '@testing-library/react';
import type { PropsWithChildren, ReactNode } from 'react';

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { prepareDeferred } from '@supertool/port-fakes/src/prepare-deferred';

import type { DeleteAccountAction } from '../api/create-delete-account-action';

import { DeleteAccountSection } from './DeleteAccountSection';

vi.mock('next/navigation', () => ({ unstable_rethrow: vi.fn() }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: ({ children }: PropsWithChildren) => <a href="/sign-in">{children}</a>,
}));

const MESSAGES = {
  deleteAccount: {
    openButton: 'Delete account',
    title: 'Delete the account?',
    description: 'This deletes all of your data.',
    confirmLabel: 'Type {email} to confirm',
    confirmPlaceholder: 'Enter your email address',
    confirmButton: 'Delete my account',
    cancelButton: 'Cancel',
    errors: {
      emailMismatch: 'Email address does not match.',
      deleteAccountFailed: 'Failed to delete account.',
      UNKNOWN: 'Something went wrong.',
    },
  },
  session: { expired: 'The session is over. <link>Sign in</link> again.' },
};

const deleteAccount = vi.fn<DeleteAccountAction>();

const EMAIL = 'operator@example.com';

const renderWithMessages = (ui: ReactNode): RenderResult =>
  render(ui, {
    wrapper: ({ children }) => (
      <NextIntlClientProvider locale="uk" messages={MESSAGES}>
        {children}
      </NextIntlClientProvider>
    ),
  });

const renderSection = (): RenderResult =>
  renderWithMessages(<DeleteAccountSection email={EMAIL} deleteAction={deleteAccount} />);

const openDialog = (): void => {
  fireEvent.click(screen.getByRole('button', { name: 'Delete account' }));
};

const typeEmail = (): void => {
  fireEvent.change(screen.getByPlaceholderText('Enter your email address'), {
    target: { value: EMAIL },
  });
};

const getConfirmButton = (): HTMLButtonElement =>
  screen.getByRole('button', { name: 'Delete my account' });

describe('DeleteAccountSection', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('opens the confirmation dialog from the trigger', () => {
    renderSection();
    openDialog();

    expect(screen.getByText('Delete the account?')).toBeDefined();
  });

  it('keeps the confirm button disabled and shows a mismatch error for a wrong value', async () => {
    renderSection();
    openDialog();

    fireEvent.change(screen.getByPlaceholderText('Enter your email address'), {
      target: { value: 'wrong@example.com' },
    });

    expect(getConfirmButton()).toHaveProperty('disabled', true);
    expect(await screen.findByText('Email address does not match.')).toBeDefined();
    expect(deleteAccount).not.toHaveBeenCalled();
  });

  it('enables the confirm button and calls the action when the email matches', async () => {
    deleteAccount.mockResolvedValue({ status: 'success' });
    renderSection();
    openDialog();

    typeEmail();

    await waitFor(() => {
      expect(getConfirmButton()).toHaveProperty('disabled', false);
    });

    fireEvent.click(getConfirmButton());

    await waitFor(() => {
      expect(deleteAccount).toHaveBeenCalledExactlyOnceWith({ locale: 'uk' });
    });
  });

  it('does not call the action when cancelled and resets the field', () => {
    renderSection();
    openDialog();

    typeEmail();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(deleteAccount).not.toHaveBeenCalled();
    expect(screen.queryByText('Delete the account?')).toBeNull();
  });

  it('shows an inline error and keeps the dialog open when the action fails', async () => {
    deleteAccount.mockResolvedValue({ status: 'error', code: 'UNAUTHORIZED' });
    renderSection();
    openDialog();

    typeEmail();

    await waitFor(() => {
      expect(getConfirmButton()).toHaveProperty('disabled', false);
    });

    fireEvent.click(getConfirmButton());

    await waitFor(() => {
      expect(screen.getByRole('link', { name: 'Sign in' })).toBeDefined();
    });
    expect(screen.getByText('Delete the account?')).toBeDefined();
  });

  it('says that the delete failed when the request never reached the server', async () => {
    deleteAccount.mockRejectedValue(new Error('Failed to fetch'));
    renderSection();
    openDialog();

    typeEmail();
    fireEvent.click(getConfirmButton());

    await screen.findByText('Failed to delete account.');
  });
});

const submitWithEnter = async (): Promise<void> => {
  await act(async () => {
    fireEvent.submit(screen.getByPlaceholderText('Enter your email address'));
  });
};

describe('DeleteAccountSection: the Enter key', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('does not send the delete again while the first one is running', async () => {
    const answerTarget = new EventTarget();
    deleteAccount.mockReturnValue(
      new Promise((resolve) => {
        answerTarget.addEventListener('answer', () => {
          resolve({ status: 'error', code: 'UNKNOWN' });
        });
      }),
    );
    renderSection();
    openDialog();
    typeEmail();

    await submitWithEnter();
    await submitWithEnter();

    expect(deleteAccount).toHaveBeenCalledOnce();
    answerTarget.dispatchEvent(new Event('answer'));
    await screen.findByText('Something went wrong.');
  });

  it('does not send the delete again after the first one succeeded', async () => {
    deleteAccount.mockResolvedValue({ status: 'success' });
    renderSection();
    openDialog();
    typeEmail();

    await submitWithEnter();
    await waitFor(() => {
      expect(getConfirmButton()).toHaveProperty('disabled', false);
    });
    await submitWithEnter();

    expect(deleteAccount).toHaveBeenCalledOnce();
  });

  it('sends the delete again after the first one never reached the server', async () => {
    deleteAccount.mockRejectedValueOnce(new Error('Failed to fetch'));
    deleteAccount.mockResolvedValueOnce({ status: 'error', code: 'UNAUTHORIZED' });
    renderSection();
    openDialog();
    typeEmail();

    await submitWithEnter();
    await screen.findByText('Failed to delete account.');
    await submitWithEnter();

    await screen.findByRole('link', { name: 'Sign in' });
  });

  it('sends the delete again after the first one failed', async () => {
    deleteAccount.mockResolvedValueOnce({ status: 'error', code: 'UNKNOWN' });
    deleteAccount.mockResolvedValueOnce({ status: 'error', code: 'UNAUTHORIZED' });
    renderSection();
    openDialog();
    typeEmail();

    await submitWithEnter();
    await screen.findByText('Something went wrong.');
    await submitWithEnter();

    await screen.findByRole('link', { name: 'Sign in' });
  });
});

const NOTHING = 0;

const startHeldDelete = async (): Promise<() => Promise<void>> => {
  const request = prepareDeferred<Awaited<ReturnType<DeleteAccountAction>>>();
  deleteAccount.mockReturnValue(request.promise);
  renderSection();
  openDialog();
  typeEmail();
  await submitWithEnter();

  return async () => {
    await act(async () => {
      request.resolve({ status: 'error', code: 'UNKNOWN' });
      await request.promise;
    });
  };
};

const pressEscape = (): void => {
  fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' });
};

const clickBackdrop = (): void => {
  const backdropList = document.querySelectorAll(
    'body > [data-base-ui-portal] > [role="presentation"]',
  );
  expect(backdropList).not.toHaveLength(NOTHING);

  for (const backdrop of backdropList) {
    fireEvent.pointerDown(backdrop);
    fireEvent.mouseDown(backdrop);
    fireEvent.click(backdrop);
  }
};

describe('DeleteAccountSection: a close while the delete runs', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it.each([
    ['Escape', pressEscape],
    ['a click outside', clickBackdrop],
  ])('ignores %s, shows the failure, and Escape closes after it', async (_name, tryToClose) => {
    const failDelete = await startHeldDelete();

    tryToClose();

    screen.getByRole('alertdialog');
    expect(screen.getByPlaceholderText('Enter your email address')).toHaveProperty('value', EMAIL);
    await failDelete();
    expect(screen.getByRole('alert').textContent).toBe('Something went wrong.');

    pressEscape();
    await waitFor(() => {
      expect(screen.queryByRole('alertdialog')).toBeNull();
    });
  });
});
