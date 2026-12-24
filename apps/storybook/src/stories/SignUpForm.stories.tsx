import type { Meta, StoryObj } from '@storybook/react-vite';

import { NextIntlClientProvider } from 'next-intl';

import { SignUpForm } from '@supertool/features/src/auth/ui/SignUpForm';
import { PortsContext } from '@supertool/lib/src/ports-context/ports-context';
import { createFakeClientPorts } from '@supertool/port-fakes/src/create-fake-client-ports';

const messages = {
  auth: {
    email: 'Email',
    emailPlaceholder: 'you@example.com',
    password: 'Password',
    passwordPlaceholder: 'Enter your password',
    firstName: 'First name',
    firstNamePlaceholder: 'Enter your first name',
    lastName: 'Last name',
    lastNamePlaceholder: 'Enter your last name',
    errors: {
      emailInvalid: 'Please enter a valid email address',
      passwordRequired: 'Password is required',
      passwordMinLength: 'Password must be at least 8 characters',
      firstNameRequired: 'First name is required',
      firstNameMaxLength: 'First name must be at most {maxLength, number} characters',
      lastNameMaxLength: 'Last name must be at most {maxLength, number} characters',
      userExists: 'An account with this email already exists',
      rateLimited: 'Too many attempts. Please try again later.',
      generic: 'Something went wrong. Please try again.',
    },
  },
};

const PORTS = createFakeClientPorts();

const meta = {
  title: 'Features/SignUpForm',
  component: SignUpForm,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  args: { submitLabel: 'Sign up', onSuccess: () => undefined },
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
} satisfies Meta<typeof SignUpForm>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
