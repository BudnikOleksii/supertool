import type { FC, PropsWithChildren } from 'react';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { NAME_MAX_LENGTH } from '@supertool/config/src/api-limits/validation';
import type { AuthGateway, AuthResult } from '@supertool/core/src/ports/auth-gateway';
import { PortsContext } from '@supertool/lib/src/ports-context/ports-context';
import { createFakeClientPorts } from '@supertool/port-fakes/src/create-fake-client-ports';
import { prepareDeferred } from '@supertool/port-fakes/src/prepare-deferred';

import type { SignUpFormProps } from './SignUpForm';

import { SignUpForm } from './SignUpForm';
import { CONSOLE_METHOD_LIST, findLeakList } from './test-support/find-leak-list';
import { TestMessages } from './test-support/TestMessages';

const PASSWORD = 'supersecret123';
const LONGEST_NAME = 'a'.repeat(NAME_MAX_LENGTH);
const TOO_LONG_NAME = `${LONGEST_NAME}a`;

const INPUT = {
  firstName: 'Ann',
  lastName: 'Smith',
  email: 'user@example.com',
  password: PASSWORD,
};

const INVALID_INPUT_LIST = [
  ['no first name', { firstName: '' }, 'First name is required'],
  [
    'a first name that is too long',
    { firstName: TOO_LONG_NAME },
    'First name must be at most 100 characters',
  ],
  [
    'a last name that is too long',
    { lastName: TOO_LONG_NAME },
    'Last name must be at most 100 characters',
  ],
] as const;

const FAILURE_LIST = [
  ['USER_ALREADY_EXISTS', 'An account with this email already exists'],
  ['UNKNOWN', 'Something went wrong. Please try again.'],
] as const;

const FIRST_FAILURE = 'An account with this email already exists';
const TRY_COUNT = 2;

const signUp = vi.fn<AuthGateway['signUp']>();
const PORTS = createFakeClientPorts({ auth: { signUp } });
const onSuccess = vi.fn<SignUpFormProps['onSuccess']>();

const TestProviders: FC<PropsWithChildren> = ({ children }) => (
  <TestMessages>
    <PortsContext value={PORTS}>{children}</PortsContext>
  </TestMessages>
);

const renderForm = (): void => {
  render(<SignUpForm onSuccess={onSuccess} submitLabel="Sign up" />, { wrapper: TestProviders });
};

const fillForm = (overrides: Partial<typeof INPUT> = {}): void => {
  const { firstName, lastName, email, password } = { ...INPUT, ...overrides };

  fireEvent.change(screen.getByLabelText('First name'), { target: { value: firstName } });
  fireEvent.change(screen.getByLabelText('Last name'), { target: { value: lastName } });
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: email } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: password } });
};

const getSubmitButton = (): HTMLElement => screen.getByRole('button', { name: 'Sign up' });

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
  signUp.mockResolvedValueOnce({ ok: false, code: 'USER_ALREADY_EXISTS' });
  renderForm();
  fillForm();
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

describe('SignUpForm', () => {
  it('renders the first name, last name, email and password fields and a submit button', () => {
    renderForm();

    screen.getByLabelText('First name');
    screen.getByLabelText('Last name');
    screen.getByLabelText('Email');
    screen.getByLabelText('Password');
    screen.getByRole('button', { name: 'Sign up' });
  });

  it('blocks the untouched form', async () => {
    renderForm();

    fireEvent.click(getSubmitButton());

    await screen.findByText('First name is required');
    screen.getByText('Please enter a valid email address');
    screen.getByText('Password must be at least 8 characters');
    expect(signUp).not.toHaveBeenCalled();
  });

  it.each(INVALID_INPUT_LIST)('blocks %s', async (_name, overrides, text) => {
    renderForm();

    fillForm(overrides);
    fireEvent.click(getSubmitButton());

    await screen.findByText(text);
    expect(signUp).not.toHaveBeenCalled();
  });

  it('sends the composed name and reports the success to its host', async () => {
    signUp.mockResolvedValue({ ok: true });
    renderForm();

    fillForm();
    fireEvent.click(getSubmitButton());

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalledOnce();
    });
    expect(signUp).toHaveBeenCalledExactlyOnceWith({ ...INPUT, name: 'Ann Smith', locale: 'en' });
  });

  it('sends the language of the page', async () => {
    signUp.mockResolvedValue({ ok: true });
    render(
      <NextIntlClientProvider locale="uk">
        <SignUpForm onSuccess={onSuccess} submitLabel="Sign up" />
      </NextIntlClientProvider>,
      { wrapper: TestProviders },
    );

    fillForm();
    fireEvent.click(getSubmitButton());

    await waitFor(() => {
      expect(signUp).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ locale: 'uk' }));
    });
  });

  it('accepts names of the maximum length, surrounded by spaces', async () => {
    signUp.mockResolvedValue({ ok: true });
    renderForm();

    fillForm({ firstName: ` ${LONGEST_NAME} `, lastName: ` ${LONGEST_NAME} ` });
    fireEvent.click(getSubmitButton());

    await waitFor(() => {
      expect(signUp).toHaveBeenCalledExactlyOnceWith({
        ...INPUT,
        firstName: LONGEST_NAME,
        lastName: LONGEST_NAME,
        name: `${LONGEST_NAME} ${LONGEST_NAME}`,
        locale: 'en',
      });
    });
  });

  it('composes the name with one space where the names have several', async () => {
    signUp.mockResolvedValue({ ok: true });
    renderForm();

    fillForm({ firstName: 'Ann  Marie', lastName: 'van  Dyke' });
    fireEvent.click(getSubmitButton());

    await waitFor(() => {
      expect(signUp).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ name: 'Ann Marie van Dyke' }),
      );
    });
  });

  it('leaves out an empty last name', async () => {
    signUp.mockResolvedValue({ ok: true });
    renderForm();

    fillForm({ lastName: '' });
    fireEvent.click(getSubmitButton());

    await waitFor(() => {
      expect(signUp).toHaveBeenCalledExactlyOnceWith({
        firstName: 'Ann',
        name: 'Ann',
        email: INPUT.email,
        password: PASSWORD,
        locale: 'en',
      });
    });
  });

  it.each(FAILURE_LIST)('shows the message of %s and can be sent again', async (code, text) => {
    signUp.mockResolvedValue({ ok: false, code });
    renderForm();

    fillForm();
    fireEvent.click(getSubmitButton());

    await screen.findByText(text);
    await waitForSubmitButton({ disabled: false });
    expect(onSuccess).not.toHaveBeenCalled();
  });
});

describe('SignUpForm: one request at a time', () => {
  it('sends one request for a double click', async () => {
    const request = prepareDeferred<AuthResult>();
    signUp.mockReturnValue(request.promise);
    renderForm();

    fillForm();
    doubleClickSubmit();

    await waitFor(() => {
      expect(signUp).toHaveBeenCalled();
    });
    await waitForSubmitButton({ disabled: true });

    request.resolve({ ok: false, code: 'UNKNOWN' });
    await waitForSubmitButton({ disabled: false });
    expect(signUp).toHaveBeenCalledOnce();
  });

  it('sends nothing more after the account was created', async () => {
    signUp.mockResolvedValue({ ok: true });
    renderForm();

    fillForm();
    fireEvent.click(getSubmitButton());
    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalledOnce();
    });
    fireEvent.click(getSubmitButton());

    await waitForSubmitButton({ disabled: true });
    expect(signUp).toHaveBeenCalledOnce();
  });
});

describe('SignUpForm: the next try after a failure', () => {
  it('hides the old message when a field breaks a rule', async () => {
    await submitFailedTry();

    fillForm({ email: 'not-an-email' });
    screen.getByText(FIRST_FAILURE);
    fireEvent.click(getSubmitButton());

    await screen.findByText('Please enter a valid email address');
    await waitForSubmitButton({ disabled: false });
    expect(screen.queryByText(FIRST_FAILURE)).toBeNull();
    expect(signUp).toHaveBeenCalledOnce();
  });

  it('hides the old message while the new request runs', async () => {
    const request = prepareDeferred<AuthResult>();
    await submitFailedTry();

    signUp.mockReturnValueOnce(request.promise);
    fireEvent.click(getSubmitButton());
    await waitFor(() => {
      expect(signUp).toHaveBeenCalledTimes(TRY_COUNT);
    });
    await waitForSubmitButton({ disabled: true });
    expect(screen.queryByText(FIRST_FAILURE)).toBeNull();

    request.resolve({ ok: false, code: 'UNKNOWN' });
    await waitForSubmitButton({ disabled: false });
  });

  it('shows only the message of the new failure', async () => {
    await submitFailedTry();

    signUp.mockResolvedValueOnce({ ok: false, code: 'UNKNOWN' });
    fireEvent.click(getSubmitButton());

    await screen.findByText('Something went wrong. Please try again.');
    expect(screen.queryByText(FIRST_FAILURE)).toBeNull();
    await waitForSubmitButton({ disabled: false });
  });
});

describe('SignUpForm: the password', () => {
  it('is not shown, logged or put into the address', async () => {
    const consoleWatch = watchConsole();
    signUp.mockResolvedValue({ ok: false, code: 'USER_ALREADY_EXISTS' });
    renderForm();

    fillForm();
    fireEvent.click(getSubmitButton());
    await screen.findByText('An account with this email already exists');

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
