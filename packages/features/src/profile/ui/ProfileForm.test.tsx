import type { RenderResult } from '@testing-library/react';
import type { PropsWithChildren, ReactNode } from 'react';

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeAll, describe, expect, it, onTestFinished, vi } from 'vitest';

import { NAME_MAX_LENGTH } from '@supertool/config/src/api-limits/validation';
import type { UserResponseDto } from '@supertool/core/src/api-contract/types.gen';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { prepareDeferred } from '@supertool/port-fakes/src/prepare-deferred';

import type { UpdateProfileAction } from '../api/create-update-profile-action';

import { ProfileForm } from './ProfileForm';

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: ({ children }: PropsWithChildren) => <a href="/sign-in">{children}</a>,
}));

const MESSAGES = {
  profile: {
    firstNameLabel: 'First name',
    firstNamePlaceholder: 'Your first name',
    lastNameLabel: 'Last name',
    lastNamePlaceholder: 'Your last name',
    localeLabel: 'Language',
    localeDescription: 'The language after sign-in.',
    localeOption: { en: 'English', uk: 'Ukrainian' },
    defaultCurrencyLabel: 'Default currency',
    defaultCurrencyDescription: 'The starting currency.',
    defaultCurrencyPlaceholder: 'Select a currency',
    defaultCurrencySearchLabel: 'Search currencies',
    defaultCurrencyEmptyMessage: 'No currencies found',
    submit: 'Save changes',
    updateSuccess: 'Your profile has been updated.',
    errors: {
      firstNameRequired: 'Enter your first name.',
      nameTooLong: 'Use at most {maxLength} characters.',
      VALIDATION_ERROR: 'Some details are invalid.',
      UNKNOWN: 'Something went wrong.',
    },
  },
  session: { expired: 'The session is over. <link>Sign in</link> again.' },
};

const updateProfile = vi.fn<UpdateProfileAction>();

const PROFILE: UserResponseDto = {
  id: 'user-id',
  email: 'ann@example.com',
  name: 'Ann Smith',
  firstName: 'Ann',
  lastName: 'Smith',
  role: 'user',
  locale: 'en',
  defaultCurrency: null,
  onboardingCompleted: true,
};

const renderWithMessages = (ui: ReactNode): RenderResult =>
  render(ui, {
    wrapper: ({ children }) => (
      <NextIntlClientProvider locale="uk" messages={MESSAGES}>
        {children}
      </NextIntlClientProvider>
    ),
  });

const renderForm = (profile: UserResponseDto = PROFILE): RenderResult =>
  renderWithMessages(<ProfileForm profile={profile} hasCurrency updateAction={updateProfile} />);

const typeInto = (label: string, value: string): void => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};

const waitForSubmitButton = async ({ isDisabled }: { isDisabled: boolean }): Promise<void> => {
  await waitFor(() => {
    expect(screen.getByRole('button', { name: 'Save changes' })).toHaveProperty(
      'disabled',
      isDisabled,
    );
  });
};

const getAlertTextList = (): (string | null)[] =>
  screen.queryAllByRole('alert').map(({ textContent }) => textContent);

const submitAndWaitForMessage = async (text: string): Promise<void> => {
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  await screen.findByText(text);
  await waitForSubmitButton({ isDisabled: false });
  expect(getAlertTextList()).toEqual([text]);
};

const submitAndHoldRequest = async (): Promise<(answer: ActionState) => Promise<void>> => {
  const request = prepareDeferred<ActionState>();
  const answerRequest = async (answer: ActionState): Promise<void> => {
    await act(async () => {
      request.resolve(answer);
      await request.promise;
    });
  };
  onTestFinished(async () => {
    await answerRequest({ status: 'success' });
  });
  updateProfile.mockReturnValueOnce(request.promise);
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  await waitForSubmitButton({ isDisabled: true });

  return answerRequest;
};

describe('ProfileForm', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('renders the fields populated from the profile', () => {
    renderForm();

    expect(screen.getByLabelText('First name')).toHaveProperty('value', 'Ann');
    expect(screen.getByLabelText('Last name')).toHaveProperty('value', 'Smith');
    screen.getByRole('button', { name: 'Save changes' });
  });

  it('shows a validation error and does not submit when the first name is empty', async () => {
    updateProfile.mockResolvedValue({ status: 'success' });
    renderForm();

    fireEvent.change(screen.getByLabelText('First name'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await screen.findByText('Enter your first name.');
    expect(updateProfile).not.toHaveBeenCalled();
  });

  it('invokes the update action with the first and last name on a valid submit', async () => {
    updateProfile.mockResolvedValue({ status: 'success' });
    renderForm();

    fireEvent.change(screen.getByLabelText('Last name'), { target: { value: 'Jones' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => {
      expect(updateProfile).toHaveBeenCalledWith(
        expect.objectContaining({ firstName: 'Ann', lastName: 'Jones', locale: 'en' }),
      );
    });
  });

  it('disables the submit button while the action is pending', async () => {
    const answerTarget = new EventTarget();
    updateProfile.mockReturnValue(
      new Promise((resolve) => {
        answerTarget.addEventListener('answer', () => {
          resolve({ status: 'success' });
        });
      }),
    );
    renderForm();

    const submitButton = screen.getByRole('button', { name: 'Save changes' });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(submitButton).toHaveProperty('disabled', true);
    });

    answerTarget.dispatchEvent(new Event('answer'));
    await waitFor(() => {
      expect(submitButton).toHaveProperty('disabled', false);
    });
  });

  it('says that the profile was saved', async () => {
    updateProfile.mockResolvedValue({ status: 'success' });
    renderForm();

    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await screen.findByText('Your profile has been updated.');
  });

  it('shows the message of a failed save, and the sign-in link when the session is over', async () => {
    updateProfile.mockResolvedValueOnce({ status: 'error', code: 'CONFLICT' });
    updateProfile.mockResolvedValueOnce({ status: 'error', code: 'UNAUTHORIZED' });
    renderForm();

    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await screen.findByText('Something went wrong.');

    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await screen.findByRole('link', { name: 'Sign in' });
  });
});

describe('ProfileForm: a user without a stored first name', () => {
  const NAMELESS_PROFILE: UserResponseDto = {
    ...PROFILE,
    name: 'ann',
    firstName: null,
    lastName: null,
  };

  afterEach(() => {
    vi.resetAllMocks();
  });

  it('saves the other settings and sends no names', async () => {
    updateProfile.mockResolvedValue({ status: 'success' });
    renderForm(NAMELESS_PROFILE);

    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await screen.findByText('Your profile has been updated.');
    expect(updateProfile).toHaveBeenCalledExactlyOnceWith({ locale: 'en' });
  });

  it('asks for the first name when the last name is filled in', async () => {
    renderForm(NAMELESS_PROFILE);

    fireEvent.change(screen.getByLabelText('Last name'), { target: { value: 'Smith' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await screen.findByText('Enter your first name.');
    expect(updateProfile).not.toHaveBeenCalled();
  });
});

describe('ProfileForm: the currency field', () => {
  beforeAll(() => {
    globalThis.HTMLElement.prototype.scrollIntoView = () => {};
  });

  it('opens with ArrowDown and highlights the default currency', () => {
    renderForm({ ...PROFILE, defaultCurrency: 'USD' });
    const field = screen.getByRole('combobox', { name: 'USD' });
    expect(field.getAttribute('aria-expanded')).toBe('false');

    fireEvent.keyDown(field, { key: 'ArrowDown' });

    expect(field.getAttribute('aria-expanded')).toBe('true');
    expect(
      screen
        .getByRole('searchbox', { name: 'Search currencies' })
        .getAttribute('aria-activedescendant'),
    ).toBe(screen.getByRole('option', { name: 'USD' }).id);
  });
});

describe('ProfileForm: a tool without a currency', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it.each([null, 'USD'] as const)(
    'shows no currency and sends none when the stored one is %j',
    async (defaultCurrency) => {
      updateProfile.mockResolvedValue({ status: 'success' });
      renderWithMessages(
        <ProfileForm
          profile={{ ...PROFILE, defaultCurrency }}
          hasCurrency={false}
          updateAction={updateProfile}
        />,
      );

      expect(document.body.textContent).not.toMatch(/currenc|USD/iu);
      typeInto('First name', 'Anna');
      fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

      await screen.findByText('Your profile has been updated.');
      expect(updateProfile).toHaveBeenCalledExactlyOnceWith({
        firstName: 'Anna',
        lastName: 'Smith',
        locale: 'en',
      });
    },
  );
});

describe('ProfileForm: name limit', () => {
  it.each(['First name', 'Last name'])('names a too long value of "%s"', async (label) => {
    renderForm();

    fireEvent.change(screen.getByLabelText(label), {
      target: { value: `${'a'.repeat(NAME_MAX_LENGTH)}a` },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await screen.findByText('Use at most 100 characters.');
    expect(updateProfile).not.toHaveBeenCalled();
  });
});

describe('ProfileForm: a new submit after an answer', () => {
  const ANSWER_CASE_LIST: [string, ActionState, string][] = [
    ['an error', { status: 'error', code: 'CONFLICT' }, 'Something went wrong.'],
    ['a success', { status: 'success' }, 'Your profile has been updated.'],
  ];

  afterEach(() => {
    vi.resetAllMocks();
  });

  it.each(ANSWER_CASE_LIST)(
    'removes the message of %s while the next request runs',
    async (_name, answer, text) => {
      updateProfile.mockResolvedValueOnce(answer);
      renderForm();
      await submitAndWaitForMessage(text);

      await submitAndHoldRequest();

      expect(getAlertTextList()).toEqual([]);
    },
  );

  it.each(ANSWER_CASE_LIST)(
    'replaces the message of %s with the error of a field',
    async (_name, answer, text) => {
      updateProfile.mockResolvedValueOnce(answer);
      renderForm();
      await submitAndWaitForMessage(text);
      typeInto('First name', '');
      await screen.findByText('Enter your first name.');
      screen.getByText(text);

      fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

      await waitFor(() => {
        expect(getAlertTextList()).toEqual(['Enter your first name.']);
      });
      expect(updateProfile).toHaveBeenCalledOnce();
    },
  );

  it.each([
    ['another', 'VALIDATION_ERROR', 'Some details are invalid.'],
    ['the same', 'CONFLICT', 'Something went wrong.'],
  ] as const)('shows only %s message when the next request fails', async (_name, code, text) => {
    updateProfile.mockResolvedValueOnce({ status: 'error', code: 'CONFLICT' });
    renderForm();
    await submitAndWaitForMessage('Something went wrong.');

    const answerRequest = await submitAndHoldRequest();
    await answerRequest({ status: 'error', code });
    await waitForSubmitButton({ isDisabled: false });

    expect(getAlertTextList()).toEqual([text]);
  });

  it('keeps the typed names after a failed request', async () => {
    updateProfile.mockResolvedValueOnce({ status: 'error', code: 'CONFLICT' });
    renderForm();
    typeInto('First name', 'Olena');
    typeInto('Last name', 'Jones');

    await submitAndWaitForMessage('Something went wrong.');

    expect(screen.getByLabelText('First name')).toHaveProperty('value', 'Olena');
    expect(screen.getByLabelText('Last name')).toHaveProperty('value', 'Jones');
  });
});

const LOST_CONNECTION = new TypeError('Failed to fetch');

const typeNewNames = (): void => {
  typeInto('First name', 'Olena');
  typeInto('Last name', 'Jones');
};

const waitForLostSave = async (): Promise<void> => {
  await screen.findByText('Something went wrong.');
  await waitForSubmitButton({ isDisabled: false });
  expect(getAlertTextList()).toEqual(['Something went wrong.']);
  expect(screen.getByLabelText('First name')).toHaveProperty('value', 'Olena');
  expect(screen.getByLabelText('Last name')).toHaveProperty('value', 'Jones');
};

const saveAndLoseHeldRequest = async (): Promise<void> => {
  const request = prepareDeferred<void>();
  updateProfile.mockImplementationOnce(async () => {
    await request.promise;
    throw LOST_CONNECTION;
  });

  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  await waitForSubmitButton({ isDisabled: true });
  expect(getAlertTextList()).toEqual([]);

  request.resolve();
  await waitForLostSave();
};

describe('ProfileForm: a save without an answer', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('keeps the typed names, and can be tried again', async () => {
    updateProfile.mockRejectedValueOnce(LOST_CONNECTION);
    renderForm();
    typeNewNames();

    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitForLostSave();
    await saveAndLoseHeldRequest();
    updateProfile.mockResolvedValueOnce({ status: 'success' });
    await submitAndWaitForMessage('Your profile has been updated.');

    const [firstCall, ...laterCallList] = updateProfile.mock.calls;
    expect(laterCallList).toEqual([firstCall, firstCall]);
  });
});
