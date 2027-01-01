import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ComponentProps } from 'react';

import { NextIntlClientProvider } from 'next-intl';
import { expect, fn, userEvent, within } from 'storybook/test';

import { CategoryForm } from '@supertool/features/src/categories-manage/ui/CategoryForm';

type CategoryFormProps = ComponentProps<typeof CategoryForm>;
type Category = CategoryFormProps['categoryList'][number];
type EditFormProps = Extract<CategoryFormProps, { category: Category }>;

const WARNING =
  'The monthly limit of this category will be removed when you save: a subcategory cannot have a limit.';

const MESSAGES = {
  categoriesManage: {
    incomeType: 'Income',
    expenseType: 'Expense',
    form: {
      nameLabel: 'Name',
      namePlaceholder: 'e.g. Groceries',
      typeLabel: 'Type',
      parentLabel: 'Parent category',
      parentPlaceholder: 'Select a parent category',
      parentSearchLabel: 'Search categories',
      parentEmptyMessage: 'No matching categories',
      unknownCategoryLabel: 'Unknown category',
      parentLockedMessage: 'A category that has subcategories cannot move under a parent.',
      monthlyLimitLabel: 'Monthly limit',
      monthlyLimitHelp: 'Only expenses in {currency} count towards this limit.',
      monthlyLimitOtherCurrency:
        'The saved limit is in {storedCurrency}. A changed amount will be saved in {defaultCurrency}.',
      monthlyLimitNoCurrency: 'To set a limit, choose a default currency in the settings.',
      monthlyLimitRemoved: WARNING,
      submitCreate: 'Create category',
      submitSave: 'Save changes',
      cancel: 'Cancel',
      errors: {
        nameRequired: 'Enter a category name.',
        nameTooLong: 'Use at most {maxLength} characters.',
        typeRequired: 'Choose a type.',
        monthlyLimitInvalid:
          'Enter an amount above 0 and up to 999,999,999,999.99 with at most two decimals, or leave the field empty.',
        LIMIT_CURRENCY_NOT_DEFAULT:
          'Your default currency has changed. Reload the page and set the limit again.',
        UNKNOWN: 'Something went wrong. Please try again.',
      },
    },
  },
  session: {
    expired: 'The session is over. <link>Sign in</link> again.',
  },
};

const TIMESTAMP = '2026-12-31T00:00:00.000Z';

const GROCERIES: Category = {
  id: 'groceries',
  name: 'Groceries',
  type: 'expense',
  parentId: null,
  monthlyLimit: { amount: '5000.00', currency: 'UAH' },
  createdAt: TIMESTAMP,
  updatedAt: TIMESTAMP,
};

const HOME: Category = { ...GROCERIES, id: 'home', name: 'Home', monthlyLimit: null };

const meta = {
  title: 'Features/CategoryForm',
  component: CategoryForm,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  args: {
    category: GROCERIES,
    categoryList: [GROCERIES, HOME],
    defaultCurrency: 'UAH',
    updateAction: fn<EditFormProps['updateAction']>(),
  },
  decorators: [
    (Story) => (
      <NextIntlClientProvider locale="en" messages={MESSAGES}>
        <div style={{ width: 'min(480px, calc(100vw - 32px))' }}>
          <Story />
        </div>
      </NextIntlClientProvider>
    ),
  ],
} satisfies Meta<typeof CategoryForm>;

export default meta;

type Story = StoryObj<EditFormProps>;

export const StoredLimit: Story = {};

export const LimitRemovedByParent: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.click(canvas.getByRole('combobox', { name: 'Select a parent category' }));
    await userEvent.click(
      await within(canvasElement.ownerDocument.body).findByRole('option', { name: 'Home' }),
    );

    await expect(await canvas.findByRole('alert')).toHaveTextContent(WARNING);
    await expect(canvas.queryByLabelText('Monthly limit')).toBeNull();
  },
};

export const OtherCurrency: Story = { args: { defaultCurrency: 'USD' } };

export const NoDefaultCurrency: Story = { args: { defaultCurrency: null } };

export const WrongLimit: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const field = canvas.getByLabelText('Monthly limit');

    await userEvent.clear(field);
    await userEvent.type(field, '0');
    await userEvent.click(canvas.getByRole('button', { name: 'Save changes' }));

    await expect(await canvas.findByRole('alert')).toBeVisible();
    await expect(field).toHaveFocus();
  },
};
