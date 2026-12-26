import type { FC, PropsWithChildren } from 'react';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { AuthGateway, AuthResult } from '@supertool/core/src/ports/auth-gateway';
import { PortsContext } from '@supertool/lib/src/ports-context/ports-context';
import { createFakeClientPorts } from '@supertool/port-fakes/src/create-fake-client-ports';
import { prepareDeferred } from '@supertool/port-fakes/src/prepare-deferred';

import type { SignInFormProps } from './SignInForm';

import { SignInForm } from './SignInForm';
import { CONSOLE_METHOD_LIST, findLeakList } from './test-support/find-leak-list';
import { TestMessages } from './test-support/TestMessages';

const EMAIL = 'user@example.com';
const PASSWORD = 'supersecret123';

const FAILURE_LIST = [
  ['INVALID_EMAIL_OR_PASSWORD', 'Invalid email or password'],
  ['TOO_MANY_REQUESTS', 'Too many attempts. Please try again later.'],
  ['UNKNOWN', 'Something went wrong. Please try again.'],
] as const;

const FIRST_FAILURE = 'Invalid email or password';
const TRY_COUNT = 2;

const signIn = vi.fn<AuthGateway['signIn']>();
const PORTS = createFakeClientPorts({ auth: { signIn } });
const onSuccess = vi.fn<SignInFormProps['onSuccess']>();

const TestProviders: FC<PropsWithChildren> = ({ children }) => (
  <TestMessages>
    <PortsContext value={PORTS}>{children}</PortsContext>
  </TestMessages>
);

const renderForm = (): void => {
  render(<SignInForm onSuccess={onSuccess} submitLabel="Sign in" />, { wrapper: TestProviders });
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

const submitFailedTry = async (): Promise<void> => {
  signIn.mockResolvedValueOnce({ ok: false, code: 'INVALID_EMAIL_OR_PASSWORD' });
  renderForm();
  fillCredentials(EMAIL, PASSWORD);
  fireEvent.click(getSubmitButton());
  await screen.findByText(FIRST_FAILURE);
  await waitForSubmitButton({ disabled: false });
};

const watchConsole = () => {
  const spyList = CONSOLE_METHOD_LIST.map((method) =>
    vi.spyOn(console, method).mockImplementation(() => undefined),
  );

  return { getCallList: (): unknown[] => spyList.flatMap((spy) => spy.mock.calls) };
};

afterEach(() => {
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

describe('SignInForm', () => {
  it('renders the email and password fields and a submit button', () => {
    renderForm();

    screen.getByLabelText('Email');
    screen.getByLabelText('Password');
    screen.getByRole('button', { name: 'Sign in' });
  });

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
  it('disables the submit button while the request is pending and enables it after a failure', async () => {
    const request = prepareDeferred<AuthResult>();
    signIn.mockReturnValue(request.promise);
    renderForm();

    fillCredentials(EMAIL, PASSWORD);
    fireEvent.click(getSubmitButton());
    await waitForSubmitButton({ disabled: true });

    request.resolve({ ok: false, code: 'UNKNOWN' });
    await waitForSubmitButton({ disabled: false });
  });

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

describe('SignInForm: the next try after a failure', () => {
  it('hides the old message when a field breaks a rule', async () => {
    await submitFailedTry();

    fillCredentials('not-an-email', PASSWORD);
    screen.getByText(FIRST_FAILURE);
    fireEvent.click(getSubmitButton());

    await screen.findByText('Please enter a valid email address');
    await waitForSubmitButton({ disabled: false });
    expect(screen.queryByText(FIRST_FAILURE)).toBeNull();
    expect(signIn).toHaveBeenCalledOnce();
  });

  it('hides the old message while the new request runs', async () => {
    const request = prepareDeferred<AuthResult>();
    await submitFailedTry();

    signIn.mockReturnValueOnce(request.promise);
    fireEvent.click(getSubmitButton());
    await waitFor(() => {
      expect(signIn).toHaveBeenCalledTimes(TRY_COUNT);
    });
    await waitForSubmitButton({ disabled: true });
    expect(screen.queryByText(FIRST_FAILURE)).toBeNull();

    request.resolve({ ok: false, code: 'UNKNOWN' });
    await waitForSubmitButton({ disabled: false });
  });

  it('shows only the message of the new failure', async () => {
    await submitFailedTry();

    signIn.mockResolvedValueOnce({ ok: false, code: 'TOO_MANY_REQUESTS' });
    fireEvent.click(getSubmitButton());

    await screen.findByText('Too many attempts. Please try again later.');
    expect(screen.queryByText(FIRST_FAILURE)).toBeNull();
    await waitForSubmitButton({ disabled: false });
  });
});

describe('SignInForm: the password', () => {
  it('is not shown, logged or put into the address', async () => {
    const consoleWatch = watchConsole();
    signIn.mockResolvedValue({ ok: false, code: 'INVALID_EMAIL_OR_PASSWORD' });
    renderForm();

    fillCredentials(EMAIL, PASSWORD);
    fireEvent.click(getSubmitButton());
    await screen.findByText('Invalid email or password');

    expect(
      findLeakList({ secretList: [PASSWORD], consoleCallList: consoleWatch.getCallList() }),
    ).toEqual([]);
    expect(screen.getByLabelText('Password').getAttribute('type')).toBe('password');
  });

  it('does not go into the address when the browser submits the form itself', () => {
    renderForm();

    expect(screen.getByLabelText('Password').closest('form')?.method).toBe('post');
  });
});
