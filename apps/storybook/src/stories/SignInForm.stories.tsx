import type { Meta, StoryObj } from '@storybook/react-vite';

import { NextIntlClientProvider } from 'next-intl';

import { SignInForm } from '@supertool/features/src/auth/ui/SignInForm';
import { PortsContext } from '@supertool/lib/src/ports-context/ports-context';
import { createFakeClientPorts } from '@supertool/port-fakes/src/create-fake-client-ports';

const messages = {
  auth: {
    email: 'Email',
    emailPlaceholder: 'you@example.com',
    password: 'Password',
    passwordPlaceholder: 'Enter your password',
    errors: {
      emailInvalid: 'Please enter a valid email address',
      passwordRequired: 'Password is required',
      passwordMinLength: 'Password must be at least 8 characters',
      invalidCredentials: 'Invalid email or password',
      rateLimited: 'Too many attempts. Please try again later.',
      generic: 'Something went wrong. Please try again.',
    },
  },
};

const PORTS = createFakeClientPorts();

const meta = {
  title: 'Features/SignInForm',
  component: SignInForm,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  args: { submitLabel: 'Sign in', onSuccess: () => undefined },
  decorators: [
    (Story) => (
      <NextIntlClientProvider locale="en" messages={messages}>
        <PortsContext value={PORTS}>
          <div style={{ width: 360 }}>
            <Story />
          </div>
        </PortsContext>
      </NextIntlClientProvider>
    ),
  ],
} satisfies Meta<typeof SignInForm>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
