import type { Meta, StoryObj } from '@storybook/react-vite';

import { useState } from 'react';
import { expect, screen, userEvent, waitFor, within } from 'storybook/test';

import { Combobox } from '@supertool/ui/src/combobox/Combobox';
import { FieldError } from '@supertool/ui/src/field/Field';

const OPTION_LIST = [
  { value: 'food', label: 'Food & dining' },
  { value: 'transport', label: 'Transport' },
  { value: 'housing', label: 'Housing' },
  { value: 'utilities', label: 'Utilities' },
  { value: 'entertainment', label: 'Entertainment' },
];

const LONG_LIST_LENGTH = 40;

const LONG_OPTION_LIST = Array.from({ length: LONG_LIST_LENGTH }, (_item, index) => ({
  value: `category-${index}`,
  label: `Category ${index}`,
}));

const CHOSEN_OPTION = { value: 'category-37', label: 'Category 37' };

const meta = {
  title: 'Primitives/Combobox',
  component: Combobox,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  args: { optionList: OPTION_LIST },
} satisfies Meta<typeof Combobox>;

export default meta;

type Story = StoryObj<typeof meta>;

const expectOptionInView = async (option: HTMLElement): Promise<void> => {
  await waitFor(async () => {
    const optionBox = option.getBoundingClientRect();
    const listBox = screen.getByRole('listbox').getBoundingClientRect();

    await expect(optionBox.top).toBeGreaterThanOrEqual(listBox.top);
    await expect(optionBox.bottom).toBeLessThanOrEqual(listBox.bottom);
  });
};

const ComboboxDemo = () => {
  const [value, setValue] = useState('');

  return (
    <div style={{ width: 280 }}>
      <Combobox
        optionList={OPTION_LIST}
        value={value}
        onValueChange={setValue}
        placeholder="Select a category"
        searchLabel="Search categories"
        emptyMessage="No categories found"
      />
    </div>
  );
};

export const Default: Story = {
  render: () => <ComboboxDemo />,
};

export const Open: Story = {
  render: () => <ComboboxDemo />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.click(canvas.getByRole('combobox', { name: 'Select a category' }));
    await userEvent.type(
      await screen.findByRole('searchbox', { name: 'Search categories' }),
      'Trans',
    );
    await screen.findByRole('option', { name: 'Transport' });
  },
};

export const Descriptions: Story = {
  args: {
    optionList: [
      { value: 'soup', label: 'Soup', description: '125 kcal per portion' },
      { value: 'large-soup', label: 'Soup', description: '300 kcal per portion' },
      { value: 'water', label: 'Water' },
    ],
    placeholder: 'Choose a dish',
  },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('combobox'));
    await screen.findByRole('option', { name: 'Soup 300 kcal per portion' });
  },
};

export const Error: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: 12, width: 280 }}>
      <Combobox
        optionList={OPTION_LIST}
        placeholder="Select a category"
        fieldLabel="Category"
        error
        errorId="combobox-error"
      />
      <FieldError id="combobox-error" errors={[{ message: 'Choose a category.' }]} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole('combobox', {
      name: 'Category, Select a category',
    });

    await expect(trigger).toBeInvalid();
    await expect(trigger).toHaveAccessibleDescription('Choose a category.');
  },
};

export const UnknownValue: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: 16, width: 280 }}>
      <Combobox
        optionList={OPTION_LIST}
        value="removed"
        placeholder="Select a category"
        unknownValueLabel="Unknown category"
      />
      <Combobox optionList={OPTION_LIST} value="" placeholder="Select a category" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const unknownStyle = getComputedStyle(canvas.getByText('Unknown category'));
    const placeholderStyle = getComputedStyle(canvas.getByText('Select a category'));

    await expect(unknownStyle.fontStyle).toBe('italic');
    await expect(placeholderStyle.fontStyle).toBe('normal');
    await expect(unknownStyle.color).not.toBe(placeholderStyle.color);
  },
};

export const OpenedWithKeyboard: Story = {
  render: () => (
    <div style={{ width: 280 }}>
      <Combobox
        optionList={LONG_OPTION_LIST}
        value={CHOSEN_OPTION.value}
        searchLabel="Search categories"
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole('combobox', { name: CHOSEN_OPTION.label });

    trigger.focus();
    await userEvent.keyboard('{ArrowDown}');
    const input = await screen.findByRole('searchbox', { name: 'Search categories' });
    const option = screen.getByRole('option', { name: CHOSEN_OPTION.label });
    await waitFor(async () => {
      await expect(input).toHaveFocus();
    });
    await expect(input).toHaveAttribute('aria-activedescendant', option.id);

    await expectOptionInView(option);
  },
};
