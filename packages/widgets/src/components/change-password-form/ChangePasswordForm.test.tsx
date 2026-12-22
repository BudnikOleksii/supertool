import type { FC, PropsWithChildren } from 'react';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { AuthGateway, AuthResult } from '@supertool/core/src/ports/auth-gateway';
import type { ClientPorts } from '@supertool/core/src/ports/registry';
import { PortsContext } from '@supertool/lib/src/ports-context/ports-context';

import { ChangePasswordForm } from './ChangePasswordForm';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

const changePassword = vi.fn<AuthGateway['changePassword']>();

const PORTS: ClientPorts = {
  auth: { signIn: vi.fn(), signUp: vi.fn(), changePassword, signOut: vi.fn() },
};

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
    render(<ChangePasswordForm />, { wrapper: PortsWrapper });

    screen.getByLabelText('currentPassword');
    screen.getByLabelText('newPassword');
    screen.getByLabelText('confirmPassword');
    screen.getByRole('button', { name: SUBMIT_LABEL });
  });

  it('blocks submission and shows a min-length error for a short new password', async () => {
    render(<ChangePasswordForm />, { wrapper: PortsWrapper });

    fillForm('supersecret123', 'short', 'short');
    fireEvent.click(screen.getByRole('button', { name: SUBMIT_LABEL }));

    await screen.findByText('passwordMinLength');
    expect(changePassword).not.toHaveBeenCalled();
  });

  it('blocks submission and shows a mismatch error when confirm differs from new', async () => {
    render(<ChangePasswordForm />, { wrapper: PortsWrapper });

    fillForm('supersecret123', 'brandnewpass456', 'brandnewpass999');
    fireEvent.click(screen.getByRole('button', { name: SUBMIT_LABEL }));

    await screen.findByText('passwordsMismatch');
    expect(changePassword).not.toHaveBeenCalled();
  });

  it('calls the auth port with the current and new password on a valid submit', async () => {
    changePassword.mockResolvedValue({ ok: true });
    render(<ChangePasswordForm />, { wrapper: PortsWrapper });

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
    render(<ChangePasswordForm />, { wrapper: PortsWrapper });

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
    render(<ChangePasswordForm />, { wrapper: PortsWrapper });

    fillForm('wrongcurrent123', 'brandnewpass456', 'brandnewpass456');
    fireEvent.click(screen.getByRole('button', { name: SUBMIT_LABEL }));

    await screen.findByText('invalidCurrentPassword');
  });

  it('disables the submit button while the request is pending and enables it after a failure', async () => {
    const finishRequest = vi.fn<(result: AuthResult) => void>();
    changePassword.mockReturnValue(
      new Promise((resolve) => {
        finishRequest.mockImplementation(resolve);
      }),
    );
    render(<ChangePasswordForm />, { wrapper: PortsWrapper });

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
    render(<ChangePasswordForm />, { wrapper: PortsWrapper });

    fillForm('supersecret123', 'brandnewpass456', 'brandnewpass456');
    fireEvent.click(screen.getByRole('button', { name: SUBMIT_LABEL }));

    await screen.findByText('generic');
    await waitFor(() => {
      expect(screen.getByRole('button', { name: SUBMIT_LABEL })).toHaveProperty('disabled', false);
    });
    expect(screen.queryByText('passwordChangeSuccess')).toBeNull();
  });
});
