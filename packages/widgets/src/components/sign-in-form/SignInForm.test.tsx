import type { FC, PropsWithChildren } from 'react';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { AuthGateway, AuthResult } from '@supertool/core/src/ports/auth-gateway';
import type { ClientPorts } from '@supertool/core/src/ports/registry';
import { PortsContext } from '@supertool/lib/src/ports-context/ports-context';

import { SignInForm } from './SignInForm';

const EXPECTED_SINGLE_CALL = 1;

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

const signIn = vi.fn<AuthGateway['signIn']>();

const PORTS: ClientPorts = {
  auth: { signIn, signUp: vi.fn(), changePassword: vi.fn(), signOut: vi.fn() },
};

const PortsWrapper: FC<PropsWithChildren> = ({ children }) => (
  <PortsContext value={PORTS}>{children}</PortsContext>
);

const fillCredentials = (email: string, password: string): void => {
  fireEvent.change(screen.getByLabelText('email'), { target: { value: email } });
  fireEvent.change(screen.getByLabelText('password'), { target: { value: password } });
};

describe('SignInForm', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('renders the email and password fields and a submit button', () => {
    render(<SignInForm onSuccess={vi.fn()} submitLabel="Sign in" />, { wrapper: PortsWrapper });

    screen.getByLabelText('email');
    screen.getByLabelText('password');
    screen.getByRole('button', { name: 'Sign in' });
  });

  it('shows a validation error for an invalid email', async () => {
    render(<SignInForm onSuccess={vi.fn()} submitLabel="Sign in" />, { wrapper: PortsWrapper });

    fillCredentials('not-an-email', 'supersecret123');
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    await screen.findByText('emailInvalid');
    expect(signIn).not.toHaveBeenCalled();
  });

  it('calls the auth port and onSuccess with valid credentials', async () => {
    signIn.mockResolvedValue({ ok: true });
    const onSuccess = vi.fn();
    render(<SignInForm onSuccess={onSuccess} submitLabel="Sign in" />, { wrapper: PortsWrapper });

    fillCredentials('user@example.com', 'supersecret123');
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => {
      expect(signIn).toHaveBeenCalledWith({
        email: 'user@example.com',
        password: 'supersecret123',
      });
    });
    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalledTimes(EXPECTED_SINGLE_CALL);
    });
  });

  it('disables the submit button while the request is pending and enables it after a failure', async () => {
    const finishRequest = vi.fn<(result: AuthResult) => void>();
    signIn.mockReturnValue(
      new Promise((resolve) => {
        finishRequest.mockImplementation(resolve);
      }),
    );
    render(<SignInForm onSuccess={vi.fn()} submitLabel="Sign in" />, { wrapper: PortsWrapper });

    fillCredentials('user@example.com', 'supersecret123');
    const submitButton = screen.getByRole('button', { name: 'Sign in' });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(submitButton).toHaveProperty('disabled', true);
    });

    finishRequest({ ok: false, code: 'UNKNOWN' });

    await waitFor(() => {
      expect(submitButton).toHaveProperty('disabled', false);
    });
  });

  it('surfaces an invalid-credentials error from the auth port', async () => {
    signIn.mockResolvedValue({ ok: false, code: 'INVALID_EMAIL_OR_PASSWORD' });
    render(<SignInForm onSuccess={vi.fn()} submitLabel="Sign in" />, { wrapper: PortsWrapper });

    fillCredentials('user@example.com', 'supersecret123');
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    await screen.findByText('invalidCredentials');
  });

  it.each([
    ['UNKNOWN', 'generic'],
    ['TOO_MANY_REQUESTS', 'rateLimited'],
  ])('shows the message of %s and enables the button again', async (code, messageKey) => {
    signIn.mockResolvedValue({ ok: false, code });
    const onSuccess = vi.fn();
    render(<SignInForm onSuccess={onSuccess} submitLabel="Sign in" />, { wrapper: PortsWrapper });

    fillCredentials('user@example.com', 'supersecret123');
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    await screen.findByText(messageKey);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Sign in' })).toHaveProperty('disabled', false);
    });
    expect(onSuccess).not.toHaveBeenCalled();
  });
});
