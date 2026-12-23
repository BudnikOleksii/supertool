import type { FC, PropsWithChildren } from 'react';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { AuthGateway, AuthResult } from '@supertool/core/src/ports/auth-gateway';
import { PortsContext } from '@supertool/lib/src/ports-context/ports-context';
import { createFakeClientPorts } from '@supertool/port-fakes/src/create-fake-client-ports';

import { ChangePasswordForm } from './ChangePasswordForm';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

const changePassword = vi.fn<AuthGateway['changePassword']>();

const SESSION_EXPIRED_MESSAGE = <a href="/sign-in">session expired</a>;

const PORTS = createFakeClientPorts({ auth: { changePassword } });

const PortsWrapper: FC<PropsWithChildren> = ({ children }) => (
  <PortsContext value={PORTS}>{children}</PortsContext>
);

const SUBMIT_LABEL = 'changePasswordSubmit';

const fillForm = (currentPassword: string, newPassword: string, confirmPassword: string): void => {
  fireEvent.change(screen.getByLabelText('currentPassword'), {
    target: { value: currentPassword },
  });
  fireEvent.change(screen.getByLabelText('newPassword'), { target: { value: newPassword } });
  fireEvent.change(screen.getByLabelText('confirmPassword'), {
    target: { value: confirmPassword },
  });
};

describe('ChangePasswordForm', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('renders the current, new and confirm password fields and a submit button', () => {
    render(<ChangePasswordForm sessionExpiredMessage={SESSION_EXPIRED_MESSAGE} />, {
      wrapper: PortsWrapper,
    });

    screen.getByLabelText('currentPassword');
    screen.getByLabelText('newPassword');
    screen.getByLabelText('confirmPassword');
    screen.getByRole('button', { name: SUBMIT_LABEL });
  });

  it('blocks submission and shows a min-length error for a short new password', async () => {
    render(<ChangePasswordForm sessionExpiredMessage={SESSION_EXPIRED_MESSAGE} />, {
      wrapper: PortsWrapper,
    });

    fillForm('supersecret123', 'short', 'short');
    fireEvent.click(screen.getByRole('button', { name: SUBMIT_LABEL }));

    await screen.findByText('passwordMinLength');
    expect(changePassword).not.toHaveBeenCalled();
  });

  it('blocks submission and shows a mismatch error when confirm differs from new', async () => {
    render(<ChangePasswordForm sessionExpiredMessage={SESSION_EXPIRED_MESSAGE} />, {
      wrapper: PortsWrapper,
    });

    fillForm('supersecret123', 'brandnewpass456', 'brandnewpass999');
    fireEvent.click(screen.getByRole('button', { name: SUBMIT_LABEL }));

    await screen.findByText('passwordsMismatch');
    expect(changePassword).not.toHaveBeenCalled();
  });

  it('calls the auth port with the current and new password on a valid submit', async () => {
    changePassword.mockResolvedValue({ ok: true });
    render(<ChangePasswordForm sessionExpiredMessage={SESSION_EXPIRED_MESSAGE} />, {
      wrapper: PortsWrapper,
    });

    fillForm('supersecret123', 'brandnewpass456', 'brandnewpass456');
    fireEvent.click(screen.getByRole('button', { name: SUBMIT_LABEL }));

    await waitFor(() => {
      expect(changePassword).toHaveBeenCalledWith({
        currentPassword: 'supersecret123',
        newPassword: 'brandnewpass456',
      });
    });
  });

  it('shows the success confirmation and resets the fields after a successful change', async () => {
    changePassword.mockResolvedValue({ ok: true });
    render(<ChangePasswordForm sessionExpiredMessage={SESSION_EXPIRED_MESSAGE} />, {
      wrapper: PortsWrapper,
    });

    fillForm('supersecret123', 'brandnewpass456', 'brandnewpass456');
    fireEvent.click(screen.getByRole('button', { name: SUBMIT_LABEL }));

    await screen.findByText('passwordChangeSuccess');
    await waitFor(() => {
      expect(screen.getByLabelText('currentPassword')).toHaveProperty('value', '');
    });
    expect(screen.getByLabelText('newPassword')).toHaveProperty('value', '');
    expect(screen.getByLabelText('confirmPassword')).toHaveProperty('value', '');
  });

  it('maps a wrong current password to the localized invalidCurrentPassword message', async () => {
    changePassword.mockResolvedValue({ ok: false, code: 'INVALID_PASSWORD' });
    render(<ChangePasswordForm sessionExpiredMessage={SESSION_EXPIRED_MESSAGE} />, {
      wrapper: PortsWrapper,
    });

    fillForm('wrongcurrent123', 'brandnewpass456', 'brandnewpass456');
    fireEvent.click(screen.getByRole('button', { name: SUBMIT_LABEL }));

    await screen.findByText('invalidCurrentPassword');
  });

  it('shows the message of an expired session and keeps the typed values', async () => {
    changePassword.mockResolvedValue({ ok: false, code: 'UNAUTHORIZED' });
    render(<ChangePasswordForm sessionExpiredMessage={SESSION_EXPIRED_MESSAGE} />, {
      wrapper: PortsWrapper,
    });

    fillForm('supersecret123', 'brandnewpass456', 'brandnewpass456');
    fireEvent.click(screen.getByRole('button', { name: SUBMIT_LABEL }));

    await screen.findByRole('link', { name: 'session expired' });
    expect(screen.queryByText('generic')).toBeNull();
    expect(screen.getByLabelText('currentPassword')).toHaveProperty('value', 'supersecret123');
    expect(screen.getByLabelText('newPassword')).toHaveProperty('value', 'brandnewpass456');
  });

  it('disables the submit button while the request is pending and enables it after a failure', async () => {
    const finishRequest = vi.fn<(result: AuthResult) => void>();
    changePassword.mockReturnValue(
      new Promise((resolve) => {
        finishRequest.mockImplementation(resolve);
      }),
    );
    render(<ChangePasswordForm sessionExpiredMessage={SESSION_EXPIRED_MESSAGE} />, {
      wrapper: PortsWrapper,
    });

    fillForm('supersecret123', 'brandnewpass456', 'brandnewpass456');
    const submitButton = screen.getByRole('button', { name: SUBMIT_LABEL });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(submitButton).toHaveProperty('disabled', true);
    });

    finishRequest({ ok: false, code: 'UNKNOWN' });

    await waitFor(() => {
      expect(submitButton).toHaveProperty('disabled', false);
    });
  });

  it('shows the generic message for an unknown failure and enables the button again', async () => {
    changePassword.mockResolvedValue({ ok: false, code: 'UNKNOWN' });
    render(<ChangePasswordForm sessionExpiredMessage={SESSION_EXPIRED_MESSAGE} />, {
      wrapper: PortsWrapper,
    });

    fillForm('supersecret123', 'brandnewpass456', 'brandnewpass456');
    fireEvent.click(screen.getByRole('button', { name: SUBMIT_LABEL }));

    await screen.findByText('generic');
    await waitFor(() => {
      expect(screen.getByRole('button', { name: SUBMIT_LABEL })).toHaveProperty('disabled', false);
    });
    expect(screen.queryByText('passwordChangeSuccess')).toBeNull();
  });
});
