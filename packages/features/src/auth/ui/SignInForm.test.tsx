import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { AuthGateway, AuthResult } from '@supertool/core/src/ports/auth-gateway';
import { createFakeClientPorts } from '@supertool/port-fakes/src/create-fake-client-ports';

import type { SignInFormProps } from './SignInForm';

import { SignInForm } from './SignInForm';
import { prepareDeferred } from './test-support/prepare-deferred';
import { renderAuthForm } from './test-support/render-auth-form';
import { watchForTextLeak } from './test-support/watch-for-text-leak';

const EMAIL = 'user@example.com';
const PASSWORD = 'supersecret123';

const FAILURE_LIST = [
  ['INVALID_EMAIL_OR_PASSWORD', 'Invalid email or password'],
  ['TOO_MANY_REQUESTS', 'Too many attempts. Please try again later.'],
  ['UNKNOWN', 'Something went wrong. Please try again.'],
] as const;

const signIn = vi.fn<AuthGateway['signIn']>();
const PORTS = createFakeClientPorts({ auth: { signIn } });
const onSuccess = vi.fn<SignInFormProps['onSuccess']>();

const renderForm = (): void => {
  renderAuthForm(<SignInForm onSuccess={onSuccess} submitLabel="Sign in" />, PORTS);
};

const fillCredentials = (email: string, password: string): void => {
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: email } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: password } });
};

const getSubmitButton = (): HTMLElement => screen.getByRole('button', { name: 'Sign in' });

const doubleClickSubmit = (): void => {
  fireEvent.click(getSubmitButton());
  fireEvent.click(getSubmitButton());
};

const waitForSubmitButton = async (state: { disabled: boolean }): Promise<void> => {
  await waitFor(() => {
    expect(getSubmitButton().hasAttribute('disabled')).toBe(state.disabled);
  });
};

afterEach(() => {
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

describe('SignInForm', () => {
  it('blocks an invalid email', async () => {
    renderForm();

    fillCredentials('not-an-email', PASSWORD);
    fireEvent.click(getSubmitButton());

    await screen.findByText('Please enter a valid email address');
    expect(signIn).not.toHaveBeenCalled();
  });

  it('sends the credentials and reports the success to its host', async () => {
    signIn.mockResolvedValue({ ok: true });
    renderForm();

    fillCredentials(EMAIL, PASSWORD);
    fireEvent.click(getSubmitButton());

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalledOnce();
    });
    expect(signIn).toHaveBeenCalledExactlyOnceWith({ email: EMAIL, password: PASSWORD });
  });

  it.each(FAILURE_LIST)('shows the message of %s and can be sent again', async (code, text) => {
    signIn.mockResolvedValue({ ok: false, code });
    renderForm();

    fillCredentials(EMAIL, PASSWORD);
    fireEvent.click(getSubmitButton());

    await screen.findByText(text);
    await waitForSubmitButton({ disabled: false });
    expect(onSuccess).not.toHaveBeenCalled();
  });
});

describe('SignInForm: one request at a time', () => {
  it('sends one request for a double click', async () => {
    const request = prepareDeferred<AuthResult>();
    signIn.mockReturnValue(request.promise);
    renderForm();

    fillCredentials(EMAIL, PASSWORD);
    doubleClickSubmit();

    await waitFor(() => {
      expect(signIn).toHaveBeenCalled();
    });
    await waitForSubmitButton({ disabled: true });

    request.resolve({ ok: false, code: 'UNKNOWN' });
    await waitForSubmitButton({ disabled: false });
    expect(signIn).toHaveBeenCalledOnce();
  });

  it('stays disabled until its host has handled the success', async () => {
    const redirect = prepareDeferred<undefined>();
    signIn.mockResolvedValue({ ok: true });
    onSuccess.mockReturnValue(redirect.promise);
    renderForm();

    fillCredentials(EMAIL, PASSWORD);
    fireEvent.click(getSubmitButton());

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalledOnce();
    });
    expect(getSubmitButton().hasAttribute('disabled')).toBe(true);

    redirect.resolve(undefined);
    await waitForSubmitButton({ disabled: false });
  });
});

describe('SignInForm: the password', () => {
  it('is not shown, logged or put into the address', async () => {
    const leakWatch = watchForTextLeak();
    signIn.mockResolvedValue({ ok: false, code: 'INVALID_EMAIL_OR_PASSWORD' });
    renderForm();

    fillCredentials(EMAIL, PASSWORD);
    fireEvent.click(getSubmitButton());
    await screen.findByText('Invalid email or password');

    leakWatch.expectNoLeakOf([PASSWORD]);
    expect(screen.getByLabelText('Password').getAttribute('type')).toBe('password');
  });

  it('does not go into the address when the browser submits the form itself', () => {
    renderForm();

    expect(screen.getByLabelText('Password').closest('form')?.method).toBe('post');
  });
});
