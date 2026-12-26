import type { FC, PropsWithChildren } from 'react';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { AuthGateway, AuthResult } from '@supertool/core/src/ports/auth-gateway';
import { PortsContext } from '@supertool/lib/src/ports-context/ports-context';
import { createFakeClientPorts } from '@supertool/port-fakes/src/create-fake-client-ports';
import { prepareDeferred } from '@supertool/port-fakes/src/prepare-deferred';

import { ChangePasswordForm } from './ChangePasswordForm';
import { CONSOLE_METHOD_LIST, findLeakList } from './test-support/find-leak-list';
import { TestMessages } from './test-support/TestMessages';

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: ({ children, href }: PropsWithChildren<{ href: string }>) => <a href={href}>{children}</a>,
}));

const CURRENT_PASSWORD = 'supersecret123';
const NEW_PASSWORD = 'brandnewpass456';
const OTHER_PASSWORD = 'brandnewpass999';
const FIELD_LABEL_LIST = ['Current password', 'New password', 'Confirm new password'];
const SUCCESS_TEXT = 'Your password has been updated.';
const SIGN_IN_LINK_TEXT = 'Sign in';
const WRONG_PASSWORD_TEXT = 'Your current password is incorrect';

const FAILURE_LIST = [
  ['INVALID_PASSWORD', WRONG_PASSWORD_TEXT],
  ['TOO_MANY_REQUESTS', 'Too many attempts. Please try again later.'],
  ['UNKNOWN', 'Something went wrong. Please try again.'],
] as const;

const RESULT_LIST: [string, AuthResult, string][] = [
  ['a success', { ok: true }, SUCCESS_TEXT],
  ['a failure', { ok: false, code: 'INVALID_PASSWORD' }, WRONG_PASSWORD_TEXT],
];

const changePassword = vi.fn<AuthGateway['changePassword']>();
const PORTS = createFakeClientPorts({ auth: { changePassword } });

const TestProviders: FC<PropsWithChildren> = ({ children }) => (
  <TestMessages>
    <PortsContext value={PORTS}>{children}</PortsContext>
  </TestMessages>
);

const renderForm = (): void => {
  render(<ChangePasswordForm />, { wrapper: TestProviders });
};

const fillForm = ({ confirmPassword = NEW_PASSWORD, newPassword = NEW_PASSWORD } = {}): void => {
  const valueList = [CURRENT_PASSWORD, newPassword, confirmPassword];

  for (const [index, label] of FIELD_LABEL_LIST.entries()) {
    fireEvent.change(screen.getByLabelText(label), { target: { value: valueList[index] } });
  }
};

const getValueList = (): unknown[] =>
  FIELD_LABEL_LIST.map((label) => screen.getByLabelText<HTMLInputElement>(label).value);

const getSubmitButton = (): HTMLElement => screen.getByRole('button', { name: 'Change password' });

const doubleClickSubmit = (): void => {
  fireEvent.click(getSubmitButton());
  fireEvent.click(getSubmitButton());
};

const waitForSubmitButton = async (state: { disabled: boolean }): Promise<void> => {
  await waitFor(() => {
    expect(getSubmitButton().hasAttribute('disabled')).toBe(state.disabled);
  });
};

const submitAndWaitForResult = async (result: AuthResult, text: string): Promise<void> => {
  changePassword.mockResolvedValue(result);
  fillForm();
  fireEvent.click(getSubmitButton());
  await screen.findByText(text);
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

describe('ChangePasswordForm', () => {
  it('renders the current, new and confirm password fields and a submit button', () => {
    renderForm();

    screen.getByLabelText('Current password');
    screen.getByLabelText('New password');
    screen.getByLabelText('Confirm new password');
    screen.getByRole('button', { name: 'Change password' });
  });

  it('blocks a new password that is too short', async () => {
    renderForm();

    fillForm({ newPassword: 'short', confirmPassword: 'short' });
    fireEvent.click(getSubmitButton());

    await screen.findByText('Password must be at least 8 characters');
    expect(changePassword).not.toHaveBeenCalled();
  });

  it('blocks a confirmation that differs from the new password', async () => {
    renderForm();

    fillForm({ confirmPassword: OTHER_PASSWORD });
    fireEvent.click(getSubmitButton());

    await screen.findByText('Passwords do not match');
    expect(changePassword).not.toHaveBeenCalled();
  });

  it('sends the current and the new password', async () => {
    renderForm();

    await submitAndWaitForResult({ ok: true }, SUCCESS_TEXT);

    expect(changePassword).toHaveBeenCalledExactlyOnceWith({
      currentPassword: CURRENT_PASSWORD,
      newPassword: NEW_PASSWORD,
    });
  });

  it('says that the password changed and clears the fields', async () => {
    renderForm();

    await submitAndWaitForResult({ ok: true }, SUCCESS_TEXT);

    expect(getValueList()).toEqual(['', '', '']);
  });

  it.each(FAILURE_LIST)('shows the message of %s and can be sent again', async (code, text) => {
    renderForm();

    await submitAndWaitForResult({ ok: false, code }, text);

    expect(screen.queryByText(SUCCESS_TEXT)).toBeNull();
  });

  it('shows the message of an expired session and keeps the typed values', async () => {
    renderForm();

    await submitAndWaitForResult({ ok: false, code: 'UNAUTHORIZED' }, SIGN_IN_LINK_TEXT);

    expect(screen.getByRole('link', { name: SIGN_IN_LINK_TEXT }).getAttribute('href')).toBe(
      '/sign-in',
    );
    expect(screen.queryByText('Something went wrong. Please try again.')).toBeNull();
    expect(getValueList()).toEqual([CURRENT_PASSWORD, NEW_PASSWORD, NEW_PASSWORD]);
  });

  it('disables the submit button while the request is pending and enables it after a failure', async () => {
    const request = prepareDeferred<AuthResult>();
    changePassword.mockReturnValue(request.promise);
    renderForm();

    fillForm();
    fireEvent.click(getSubmitButton());
    await waitForSubmitButton({ disabled: true });

    request.resolve({ ok: false, code: 'UNKNOWN' });
    await waitForSubmitButton({ disabled: false });
  });

  it('sends one request for a double click', async () => {
    const request = prepareDeferred<AuthResult>();
    changePassword.mockReturnValue(request.promise);
    renderForm();

    fillForm();
    doubleClickSubmit();

    await waitFor(() => {
      expect(changePassword).toHaveBeenCalled();
    });
    await waitForSubmitButton({ disabled: true });

    request.resolve({ ok: false, code: 'UNKNOWN' });
    await waitForSubmitButton({ disabled: false });
    expect(changePassword).toHaveBeenCalledOnce();
  });
});

describe('ChangePasswordForm: a second submit', () => {
  it.each(RESULT_LIST)('clears the message of %s when a field is invalid', async (...testCase) => {
    const [, result, text] = testCase;
    renderForm();
    await submitAndWaitForResult(result, text);

    fillForm({ confirmPassword: OTHER_PASSWORD });
    fireEvent.click(getSubmitButton());

    await screen.findByText('Passwords do not match');
    expect(screen.queryByText(text)).toBeNull();
    expect(changePassword).toHaveBeenCalledOnce();
  });

  it('replaces the message of a success with the one of a failure', async () => {
    renderForm();
    await submitAndWaitForResult({ ok: true }, SUCCESS_TEXT);

    await submitAndWaitForResult({ ok: false, code: 'INVALID_PASSWORD' }, WRONG_PASSWORD_TEXT);

    expect(screen.queryByText(SUCCESS_TEXT)).toBeNull();
  });
});

describe('ChangePasswordForm: the passwords', () => {
  it.each(RESULT_LIST)('are not shown or logged after %s', async (...testCase) => {
    const [, result, text] = testCase;
    const consoleWatch = watchConsole();
    renderForm();

    await submitAndWaitForResult(result, text);

    expect(
      findLeakList({
        secretList: [CURRENT_PASSWORD, NEW_PASSWORD],
        consoleCallList: consoleWatch.getCallList(),
      }),
    ).toEqual([]);
  });

  it('are not shown or logged when the confirmation differs', async () => {
    const consoleWatch = watchConsole();
    renderForm();

    fillForm({ confirmPassword: OTHER_PASSWORD });
    fireEvent.click(getSubmitButton());
    await screen.findByText('Passwords do not match');

    expect(
      findLeakList({
        secretList: [CURRENT_PASSWORD, NEW_PASSWORD, OTHER_PASSWORD],
        consoleCallList: consoleWatch.getCallList(),
      }),
    ).toEqual([]);
  });

  it('are typed into password fields of a form that never puts them into the address', () => {
    renderForm();

    const fieldList = FIELD_LABEL_LIST.map((label) =>
      screen.getByLabelText<HTMLInputElement>(label),
    );

    expect(fieldList.map(({ type }) => type)).toEqual(['password', 'password', 'password']);
    expect(fieldList.map(({ form }) => form?.method)).toEqual(['post', 'post', 'post']);
  });
});
