import type { Meta, StoryObj } from '@storybook/react-vite';

import { Textarea } from '@supertool/ui/src/textarea/Textarea';

const meta = {
  title: 'Primitives/Textarea',
  component: Textarea,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  args: { 'aria-label': 'Step', placeholder: 'What to do', rows: 3 },
} satisfies Meta<typeof Textarea>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const SeveralLines: Story = {
  args: { defaultValue: 'Chop the beetroot.\nBoil it for an hour.\nAdd salt.\nServe it hot.' },
};

export const Error: Story = { args: { error: true } };

export const Disabled: Story = { args: { disabled: true } };
