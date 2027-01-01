import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ComponentProps, FC } from 'react';

import { NextIntlClientProvider } from 'next-intl';
import { useState } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';

import { CategoryPicker } from '@supertool/entities/src/category/ui/CategoryPicker';
import { FieldError } from '@supertool/ui/src/field/Field';

type CategoryPickerProps = ComponentProps<typeof CategoryPicker>;
type Category = CategoryPickerProps['categoryList'][number];

const MESSAGES = {
  category: {
    picker: {
      placeholder: 'Select a category',
      allCategories: 'All categories',
      allInCategory: 'All {category}',
    },
  },
};

const TIMESTAMP = '2025-02-03T00:00:00.000Z';

const buildCategory = (id: string, name: string, parentId: string | null = null): Category => ({
  id,
  name,
  parentId,
  monthlyLimit: null,
  type: 'expense',
  createdAt: TIMESTAMP,
  updatedAt: TIMESTAMP,
});

const ONE_LINE_FIELD_HEIGHT = 40;
const LONG_MAIN_NAME = 'Household and everyday shopping';
const LONG_SUBCATEGORY_NAME = 'Cleaning products, light bulbs and batteries';
const LONG_NAME = `${LONG_MAIN_NAME} / ${LONG_SUBCATEGORY_NAME}`;

const CATEGORY_LIST: Category[] = [
  buildCategory('food', 'Food'),
  buildCategory('groceries', 'Groceries', 'food'),
  buildCategory('cafe', 'Cafes and restaurants', 'food'),
  buildCategory('transport', 'Transport'),
  buildCategory('taxi', 'Taxi', 'transport'),
  buildCategory('public-transport', 'Public transport', 'transport'),
  buildCategory('gifts', 'Gifts'),
];

const ControlledCategoryPicker: FC<CategoryPickerProps> = (args) => {
  const [value, setValue] = useState(args.value);

  const handleValueChange = (nextValue: string) => {
    args.onValueChange(nextValue);
    setValue(nextValue);
  };

  return <CategoryPicker {...args} value={value} onValueChange={handleValueChange} />;
};

const meta = {
  title: 'Entities/CategoryPicker',
  component: CategoryPicker,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  args: {
    categoryList: CATEGORY_LIST,
    transactionType: 'expense',
    value: '',
    onValueChange: fn(),
    ariaLabel: 'Category',
  },
  decorators: [
    (Story) => (
      <NextIntlClientProvider locale="en" messages={MESSAGES}>
        <div style={{ width: 360, height: 340 }}>
          <Story />
        </div>
      </NextIntlClientProvider>
    ),
  ],
  render: (args) => <ControlledCategoryPicker {...args} />,
} satisfies Meta<typeof CategoryPicker>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Closed: Story = {};

export const Open: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.click(canvas.getByRole('button', { name: 'Category' }));

    await expect(canvas.getByRole('option', { name: 'Food' })).toHaveFocus();
  },
};

export const WithSelectedSubcategory: Story = {
  args: { value: 'groceries' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.click(canvas.getByRole('button', { name: 'Category' }));

    await expect(canvas.getByRole('option', { name: 'Groceries' })).toHaveFocus();
  },
};

export const WithAllCategories: Story = {
  args: { ariaLabel: 'All categories', showAllOption: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.click(canvas.getByRole('button', { name: 'All categories' }));
    await userEvent.click(canvas.getByRole('option', { name: 'Transport' }));

    await expect(canvas.getByRole('option', { name: 'All Transport' })).toBeVisible();
  },
};

export const Error: Story = {
  args: { error: true },
};

export const FormFieldWithError: Story = {
  args: { isFormField: true, error: true, errorId: 'category-error' },
  render: (args) => (
    <div style={{ display: 'grid', gap: 12 }}>
      <ControlledCategoryPicker {...args} />
      <FieldError id="category-error" errors={[{ message: 'Choose a category.' }]} />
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

export const OpenFormField: Story = {
  args: { isFormField: true, value: 'groceries' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole('combobox', { name: 'Category, Food / Groceries' });

    await userEvent.click(trigger);

    await expect(canvas.getByRole('option', { name: 'Groceries' })).toHaveFocus();
    await expect(trigger).toHaveAttribute(
      'aria-controls',
      canvas.getByRole('listbox', { name: 'Category' }).id,
    );
  },
};

export const LongName: Story = {
  args: {
    isFormField: true,
    value: 'household-supplies',
    categoryList: [
      buildCategory('household', LONG_MAIN_NAME),
      buildCategory('household-supplies', LONG_SUBCATEGORY_NAME, 'household'),
    ],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole('combobox', { name: `Category, ${LONG_NAME}` });
    const text = canvas.getByText(LONG_NAME);

    await expect(text.scrollWidth).toBeLessThanOrEqual(text.clientWidth);
    await expect(trigger.getBoundingClientRect().height).toBeGreaterThan(ONE_LINE_FIELD_HEIGHT);
  },
};

export const SelectedWithKeyboard: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.tab();
    await userEvent.keyboard('{ArrowDown}t{ArrowRight}{End}{Enter}');

    const trigger = canvas.getByRole('button', { name: 'Category' });
    await expect(trigger).toHaveTextContent('Transport / Public transport');
    await expect(trigger).toHaveFocus();
  },
};
