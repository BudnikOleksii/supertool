import type { Meta, StoryObj } from '@storybook/react-vite';

import { expect, userEvent, within } from 'storybook/test';

import { RadioGroup, RadioGroupItem } from '@supertool/ui/src/radio-group/RadioGroup';

const meta = {
  title: 'Primitives/RadioGroup',
  component: RadioGroup,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
} satisfies Meta<typeof RadioGroup>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <RadioGroup defaultValue="expense" aria-label="Transaction type" style={{ width: 280 }}>
      <RadioGroupItem value="income">Income</RadioGroupItem>
      <RadioGroupItem value="expense">Expense</RadioGroupItem>
    </RadioGroup>
  ),
};

export const ThreeOptions: Story = {
  render: () => (
    <RadioGroup defaultValue="month" aria-label="Period" style={{ width: 320 }}>
      <RadioGroupItem value="day">Day</RadioGroupItem>
      <RadioGroupItem value="week">Week</RadioGroupItem>
      <RadioGroupItem value="month">Month</RadioGroupItem>
    </RadioGroup>
  ),
};

export const Disabled: Story = {
  render: () => (
    <RadioGroup defaultValue="income" aria-label="Transaction type" disabled style={{ width: 280 }}>
      <RadioGroupItem value="income">Income</RadioGroupItem>
      <RadioGroupItem value="expense">Expense</RadioGroupItem>
    </RadioGroup>
  ),
  play: async ({ canvasElement }) => {
    await userEvent.tab();
    await expect(within(canvasElement).getAllByRole('radio')).not.toContain(document.activeElement);
  },
};

export const DisabledItem: Story = {
  render: () => (
    <RadioGroup defaultValue="income" aria-label="Transaction type" style={{ width: 280 }}>
      <RadioGroupItem value="income">Income</RadioGroupItem>
      <RadioGroupItem value="expense" disabled>
        Expense
      </RadioGroupItem>
    </RadioGroup>
  ),
};

export const NoSelection: Story = {
  render: () => (
    <RadioGroup aria-label="Transaction type" style={{ width: 280 }}>
      <RadioGroupItem value="income">Income</RadioGroupItem>
      <RadioGroupItem value="expense">Expense</RadioGroupItem>
    </RadioGroup>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.tab();
    await expect(canvas.getByRole('radio', { name: 'Income' })).toHaveFocus();
    await expect(canvas.queryByRole('radio', { checked: true })).toBeNull();
  },
};
