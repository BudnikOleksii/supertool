import type { PropsWithChildren } from 'react';

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { UserResponseDto } from '@supertool/core/src/api-contract/types.gen';
import type { DeleteAccountAction } from '@supertool/features/src/delete-account/api/create-delete-account-action';
import type { UpdateProfileAction } from '@supertool/features/src/profile/api/create-update-profile-action';

import { SettingsScreen } from './SettingsScreen';

vi.mock('next/navigation', () => ({ unstable_rethrow: vi.fn() }));

vi.mock('@supertool/lib/src/ports-context/ports-context', async () => {
  const { createFakeClientPorts } =
    await import('@supertool/port-fakes/src/create-fake-client-ports');
  const ports = createFakeClientPorts();

  return { usePorts: () => ports };
});

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: ({ children }: PropsWithChildren) => <a href="/sign-in">{children}</a>,
}));

const MESSAGES = {
  settingsSurface: {
    title: 'Profile settings',
    description: 'Update your name, language, and default currency.',
    descriptionWithoutCurrency: 'Update your name and language.',
    changePasswordTitle: 'Change password',
    changePasswordDescription: 'Update the password you use to sign in.',
    dangerZoneTitle: 'Danger zone',
    dangerZoneDescription: 'Permanently delete your account and all associated data.',
  },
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
  },
  auth: {
    currentPassword: 'Current password',
    currentPasswordPlaceholder: 'Enter your current password',
    newPassword: 'New password',
    newPasswordPlaceholder: 'Enter your new password',
    confirmPassword: 'Confirm new password',
    confirmPasswordPlaceholder: 'Re-enter your new password',
    changePasswordSubmit: 'Save the password',
  },
  deleteAccount: {
    openButton: 'Delete account',
    title: 'Delete the account?',
    description: 'This deletes all of your data.',
    confirmLabel: 'Type {email} to confirm',
    confirmPlaceholder: 'Enter your email address',
    confirmButton: 'Delete my account',
    cancelButton: 'Cancel',
  },
};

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

const updateProfile = vi.fn<UpdateProfileAction>();
const deleteAccount = vi.fn<DeleteAccountAction>();

const renderScreen = (hasCurrency = true): void => {
  render(
    <NextIntlClientProvider locale="en" messages={MESSAGES}>
      <SettingsScreen
        profile={PROFILE}
        hasCurrency={hasCurrency}
        updateProfileAction={updateProfile}
        deleteAccountAction={deleteAccount}
      />
    </NextIntlClientProvider>,
  );
};

afterEach(() => {
  vi.resetAllMocks();
});

describe('SettingsScreen', () => {
  it('shows each form under its title: the profile, the password, the danger zone', () => {
    renderScreen();

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Profile settings');
    screen.getByDisplayValue('Ann');
    expect(document.body.textContent).toMatch(
      /Profile settings.*Save changes.*Change password.*Save the password.*Danger zone.*Delete account/u,
    );
  });

  it('mentions no currency in a tool without one', () => {
    renderScreen(false);

    screen.getByText('Update your name and language.');
    expect(document.body.textContent).not.toMatch(/currenc/iu);
  });

  it('saves the profile with the action of its host', async () => {
    updateProfile.mockResolvedValue({ status: 'success' });
    renderScreen();

    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await screen.findByText('Your profile has been updated.');
    expect(updateProfile).toHaveBeenCalledOnce();
    expect(deleteAccount).not.toHaveBeenCalled();
  });

  it('deletes the account of the profile with the action of its host', async () => {
    renderScreen();

    fireEvent.click(screen.getByRole('button', { name: 'Delete account' }));

    const dialog = within(screen.getByRole('alertdialog'));

    fireEvent.change(dialog.getByLabelText('Type ann@example.com to confirm'), {
      target: { value: PROFILE.email },
    });
    await waitFor(() => {
      expect(
        dialog.getByRole('button', { name: 'Delete my account' }).hasAttribute('disabled'),
      ).toBe(false);
    });
    fireEvent.click(dialog.getByRole('button', { name: 'Delete my account' }));

    await waitFor(() => {
      expect(deleteAccount).toHaveBeenCalledOnce();
    });
    expect(updateProfile).not.toHaveBeenCalled();
  });
});
