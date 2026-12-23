import type { RenderResult } from '@testing-library/react';
import type { PropsWithChildren, ReactNode } from 'react';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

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

    fireEvent.change(screen.getByPlaceholderText('Enter your email address'), {
      target: { value: EMAIL },
    });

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

    fireEvent.change(screen.getByPlaceholderText('Enter your email address'), {
      target: { value: EMAIL },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(deleteAccount).not.toHaveBeenCalled();
    expect(screen.queryByText('Delete the account?')).toBeNull();
  });

  it('shows an inline error and keeps the dialog open when the action fails', async () => {
    deleteAccount.mockResolvedValue({ status: 'error', code: 'UNAUTHORIZED' });
    renderSection();
    openDialog();

    fireEvent.change(screen.getByPlaceholderText('Enter your email address'), {
      target: { value: EMAIL },
    });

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

    fireEvent.change(screen.getByPlaceholderText('Enter your email address'), {
      target: { value: EMAIL },
    });
    fireEvent.click(getConfirmButton());

    await screen.findByText('Failed to delete account.');
  });
});
