import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ComponentProps } from 'react';

import { fn } from 'storybook/test';

import { DateField } from '@supertool/ui/src/date-field/DateField';

const meta = {
  title: 'Primitives/DateField',
  component: DateField,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  args: {
    label: 'Date',
    value: '2026-12-31',
    min: '2000-01-01',
    max: '2026-12-31',
    onValueChange: fn<ComponentProps<typeof DateField>['onValueChange']>(),
  },
} satisfies Meta<typeof DateField>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
