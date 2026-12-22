import type { FC, PropsWithChildren } from 'react';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { AuthGateway } from '@supertool/core/src/ports/auth-gateway';
import type { ClientPorts } from '@supertool/core/src/ports/registry';
import { PortsContext } from '@supertool/lib/src/ports-context/ports-context';

import { SignUpForm } from './SignUpForm';

const EXPECTED_SINGLE_CALL = 1;

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

const signUp = vi.fn<AuthGateway['signUp']>();

const PORTS: ClientPorts = {
  auth: { signIn: vi.fn(), signUp, changePassword: vi.fn(), signOut: vi.fn() },
};

const PortsWrapper: FC<PropsWithChildren> = ({ children }) => (
  <PortsContext value={PORTS}>{children}</PortsContext>
);

interface FormInput {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}

const fillForm = ({ firstName, lastName, email, password }: FormInput): void => {
  fireEvent.change(screen.getByLabelText('firstName'), { target: { value: firstName } });
  fireEvent.change(screen.getByLabelText('lastName'), { target: { value: lastName } });
  fireEvent.change(screen.getByLabelText('email'), { target: { value: email } });
  fireEvent.change(screen.getByLabelText('password'), { target: { value: password } });
};

describe('SignUpForm', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('renders the first name, last name, email and password fields and a submit button', () => {
    render(<SignUpForm onSuccess={vi.fn()} submitLabel="Sign up" />, { wrapper: PortsWrapper });

    screen.getByLabelText('firstName');
    screen.getByLabelText('lastName');
    screen.getByLabelText('email');
    screen.getByLabelText('password');
    screen.getByRole('button', { name: 'Sign up' });
  });

  it('shows a validation error when the first name is missing', async () => {
    render(<SignUpForm onSuccess={vi.fn()} submitLabel="Sign up" />, { wrapper: PortsWrapper });

    fillForm({
      firstName: '',
      lastName: 'Smith',
      email: 'user@example.com',
      password: 'supersecret123',
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign up' }));

    await screen.findByText('firstNameRequired');
    expect(signUp).not.toHaveBeenCalled();
  });

  it('calls the auth port with a composed name and onSuccess with valid input', async () => {
    signUp.mockResolvedValue({ ok: true });
    const onSuccess = vi.fn();
    render(<SignUpForm onSuccess={onSuccess} submitLabel="Sign up" />, { wrapper: PortsWrapper });

    fillForm({
      firstName: 'Oleksii',
      lastName: 'Budnik',
      email: 'user@example.com',
      password: 'supersecret123',
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign up' }));

    await waitFor(() => {
      expect(signUp).toHaveBeenCalledWith({
        firstName: 'Oleksii',
        lastName: 'Budnik',
        name: 'Oleksii Budnik',
        email: 'user@example.com',
        password: 'supersecret123',
      });
    });
    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalledTimes(EXPECTED_SINGLE_CALL);
    });
  });

  it('submits without a last name and composes the name from the first name only', async () => {
    signUp.mockResolvedValue({ ok: true });
    render(<SignUpForm onSuccess={vi.fn()} submitLabel="Sign up" />, { wrapper: PortsWrapper });

    fillForm({
      firstName: 'Oleksii',
      lastName: '',
      email: 'user@example.com',
      password: 'supersecret123',
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign up' }));

    await waitFor(() => {
      expect(signUp).toHaveBeenCalledWith({
        firstName: 'Oleksii',
        name: 'Oleksii',
        email: 'user@example.com',
        password: 'supersecret123',
      });
    });
  });

  it('surfaces a user-already-exists error from the auth port', async () => {
    signUp.mockResolvedValue({ ok: false, code: 'USER_ALREADY_EXISTS' });
    render(<SignUpForm onSuccess={vi.fn()} submitLabel="Sign up" />, { wrapper: PortsWrapper });

    fillForm({
      firstName: 'Oleksii',
      lastName: 'Budnik',
      email: 'user@example.com',
      password: 'supersecret123',
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign up' }));

    await screen.findByText('userExists');
  });

  it('shows the generic message for an unknown failure and enables the button again', async () => {
    signUp.mockResolvedValue({ ok: false, code: 'UNKNOWN' });
    const onSuccess = vi.fn();
    render(<SignUpForm onSuccess={onSuccess} submitLabel="Sign up" />, { wrapper: PortsWrapper });

    fillForm({
      firstName: 'Oleksii',
      lastName: 'Budnik',
      email: 'user@example.com',
      password: 'supersecret123',
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign up' }));

    await screen.findByText('generic');
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Sign up' })).toHaveProperty('disabled', false);
    });
    expect(onSuccess).not.toHaveBeenCalled();
  });
});
