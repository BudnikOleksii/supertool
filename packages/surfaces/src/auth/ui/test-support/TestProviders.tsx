import type { FC, PropsWithChildren } from 'react';

import { NextIntlClientProvider } from 'next-intl';

import type { ClientPorts } from '@supertool/core/src/ports/registry';
import { PortsContext } from '@supertool/lib/src/ports-context/ports-context';

const MESSAGES = {
  authSurface: {
    signIn: {
      title: 'Sign in',
      description: 'Sign in to your account',
      submit: 'Open my account',
      noAccount: "Don't have an account?",
      signUpLink: 'Sign up',
    },
    signUp: {
      title: 'Create account',
      description: 'Create a new account to get started',
      submit: 'Create my account',
      haveAccount: 'Already have an account?',
      signInLink: 'Sign in',
    },
  },
  auth: {
    email: 'Email',
    emailPlaceholder: 'you@example.com',
    password: 'Password',
    passwordPlaceholder: 'Enter your password',
    firstName: 'First name',
    firstNamePlaceholder: 'Enter your first name',
    lastName: 'Last name',
    lastNamePlaceholder: 'Enter your last name',
  },
};

interface Props extends PropsWithChildren {
  ports: ClientPorts;
}

export const TestProviders: FC<Props> = ({ children, ports }) => (
  <NextIntlClientProvider locale="en" messages={MESSAGES}>
    <PortsContext value={ports}>{children}</PortsContext>
  </NextIntlClientProvider>
);
