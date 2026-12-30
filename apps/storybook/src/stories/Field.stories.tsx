import type { Meta, StoryObj } from '@storybook/react-vite';

import { expect, within } from 'storybook/test';

import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
  FormField,
} from '@supertool/ui/src/field/Field';
import { Input } from '@supertool/ui/src/input/Input';

const meta = {
  title: 'Primitives/Field',
  component: Field,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
} satisfies Meta<typeof Field>;

export default meta;

type Story = StoryObj<typeof meta>;

const SPACE_BETWEEN_ERRORS = 4;
const WHOLE_PIXEL_DIGITS = 0;

export const Default: Story = {
  render: () => (
    <Field style={{ width: 320 }}>
      <FieldLabel htmlFor="email">Email</FieldLabel>
      <Input id="email" type="email" placeholder="you@example.com" />
      <FieldDescription>We use this to send you receipts.</FieldDescription>
    </Field>
  ),
};

export const WithError: Story = {
  render: () => (
    <Field style={{ width: 320 }}>
      <FieldLabel htmlFor="password">Password</FieldLabel>
      <Input id="password" type="password" error aria-describedby="password-error" />
      <FieldError
        id="password-error"
        errors={[{ message: 'Password must be at least 8 characters.' }]}
      />
    </Field>
  ),
  play: async ({ canvasElement }) => {
    const input = within(canvasElement).getByLabelText('Password');

    await expect(input).toBeInvalid();
    await expect(input).toHaveAccessibleDescription('Password must be at least 8 characters.');
  },
};

export const GroupedSignUp: Story = {
  render: () => (
    <FieldSet style={{ width: 320 }}>
      <FieldLegend>Create your account</FieldLegend>
      <FieldGroup>
        <FormField label="Email" htmlFor="signup-email">
          <Input id="signup-email" type="email" placeholder="you@example.com" />
        </FormField>
        <FieldSeparator>or</FieldSeparator>
        <FormField
          label="Password"
          htmlFor="signup-password"
          error={{ message: 'Password is required.' }}
        >
          <Input id="signup-password" type="password" error />
        </FormField>
      </FieldGroup>
    </FieldSet>
  ),
};

export const WithSeveralErrors: Story = {
  render: () => (
    <Field style={{ width: 320 }}>
      <FieldLabel htmlFor="new-password">Password</FieldLabel>
      <Input id="new-password" type="password" error />
      <FieldError
        errors={[
          { message: 'Use at least 8 characters.' },
          { message: 'Use at least 8 characters.' },
          {},
          { message: 'Use at least one digit.' },
        ]}
      />
    </Field>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const lengthBox = canvas.getByText('Use at least 8 characters.').getBoundingClientRect();
    const digitBox = canvas.getByText('Use at least one digit.').getBoundingClientRect();

    await expect(digitBox.top - lengthBox.bottom).toBeCloseTo(
      SPACE_BETWEEN_ERRORS,
      WHOLE_PIXEL_DIGITS,
    );
  },
};
