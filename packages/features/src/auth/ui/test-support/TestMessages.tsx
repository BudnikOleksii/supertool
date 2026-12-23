import type { FC, PropsWithChildren } from 'react';

import { NextIntlClientProvider } from 'next-intl';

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
  session: { expired: 'Your session has expired. <link>Sign in</link> again to continue.' },
};

export const TestMessages: FC<PropsWithChildren> = ({ children }) => (
  <NextIntlClientProvider locale="en" messages={MESSAGES}>
    {children}
  </NextIntlClientProvider>
);
