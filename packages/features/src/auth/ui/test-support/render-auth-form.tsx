import type { RenderResult } from '@testing-library/react';
import type { ReactNode } from 'react';

import { render } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';

import type { AuthGateway } from '@supertool/core/src/ports/auth-gateway';
import { PortsContext } from '@supertool/lib/src/ports-context/ports-context';
import { createFakeClientPorts } from '@supertool/port-fakes/src/create-fake-client-ports';

const MESSAGES = {
  auth: {
    email: 'Email',
    emailPlaceholder: 'you@example.com',
    password: 'Password',
    passwordPlaceholder: 'Enter your password',
    firstName: 'First name',
    firstNamePlaceholder: 'Enter your first name',
    lastName: 'Last name',
    lastNamePlaceholder: 'Enter your last name',
    currentPassword: 'Current password',
    currentPasswordPlaceholder: 'Enter your current password',
    newPassword: 'New password',
    newPasswordPlaceholder: 'Enter your new password',
    confirmPassword: 'Confirm new password',
    confirmPasswordPlaceholder: 'Re-enter your new password',
    changePasswordSubmit: 'Change password',
    passwordChangeSuccess: 'Your password has been updated.',
    errors: {
      emailInvalid: 'Please enter a valid email address',
      passwordRequired: 'Password is required',
      passwordMinLength: 'Password must be at least 8 characters',
      passwordsMismatch: 'Passwords do not match',
      invalidCurrentPassword: 'Your current password is incorrect',
      firstNameRequired: 'First name is required',
      firstNameMaxLength: 'First name must be at most {maxLength, number} characters',
      lastNameMaxLength: 'Last name must be at most {maxLength, number} characters',
      invalidCredentials: 'Invalid email or password',
      userExists: 'An account with this email already exists',
      rateLimited: 'Too many attempts. Please try again later.',
      generic: 'Something went wrong. Please try again.',
    },
  },
};

export const renderAuthForm = (ui: ReactNode, auth: Partial<AuthGateway>): RenderResult => {
  const ports = createFakeClientPorts({ auth });

  return render(ui, {
    wrapper: ({ children }) => (
      <NextIntlClientProvider locale="en" messages={MESSAGES}>
        <PortsContext value={ports}>{children}</PortsContext>
      </NextIntlClientProvider>
    ),
  });
};
