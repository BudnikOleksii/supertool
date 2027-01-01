import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ComponentProps } from 'react';

import { NextIntlClientProvider } from 'next-intl';
import { expect, within } from 'storybook/test';

import { CategoryTotalList } from '@supertool/features/src/transactions-by-category/ui/CategoryTotalList';

type Category = ComponentProps<typeof CategoryTotalList>['categoryList'][number];

const MESSAGES = {
  transactionsByCategory: {
    transactionCount:
      '{count, plural, =0 {No transactions} one {# transaction} other {# transactions}}',
    categoryTotal: 'Category total',
    viewCategory: 'View {category} transactions',
    typeIncome: 'Income',
    typeExpense: 'Expense',
    monthlyLimit: {
      left: '{amount} left of {limit}',
      over: '{amount} over the limit of {limit}',
      otherCurrency: 'Limit set in {currency}',
    },
  },
};

const LIMIT = { amount: '5000.00', currency: 'UAH' } as const;
const LARGEST_AMOUNT = '999999999999.99';

const buildCategory = (
  override: Pick<Category, 'categoryId' | 'categoryName'> & Partial<Category>,
): Category => ({
  parentId: null,
  type: 'expense',
  total: '0.00',
  transactionCount: 0,
  monthlyLimit: null,
  ...override,
});

const FOOD = buildCategory({
  categoryId: 'food',
  categoryName: 'Food',
  total: '3800.00',
  transactionCount: 2,
  monthlyLimit: { ...LIMIT, comparison: { result: 'left', amount: '1200.00' } },
});
const CAFE = buildCategory({
  categoryId: 'cafe',
  categoryName: 'Cafe',
  parentId: FOOD.categoryId,
  total: '800.00',
  transactionCount: 1,
});
const TRAVEL = buildCategory({
  categoryId: 'travel',
  categoryName: 'Travel',
  total: '5300.00',
  transactionCount: 3,
  monthlyLimit: { ...LIMIT, comparison: { result: 'over', amount: '300.00' } },
});
const HOTELS = buildCategory({
  categoryId: 'hotels',
  categoryName: 'Hotels',
  parentId: TRAVEL.categoryId,
  total: '4000.00',
  transactionCount: 1,
});
const PETS = buildCategory({
  categoryId: 'pets',
  categoryName: 'Pets',
  total: '120.00',
  transactionCount: 1,
  monthlyLimit: { amount: '40.00', currency: 'USD', comparison: null },
});
const HOME = buildCategory({
  categoryId: 'home',
  categoryName: 'Home',
  total: '950.00',
  transactionCount: 4,
});

const meta = {
  title: 'Features/CategoryTotalList',
  component: CategoryTotalList,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  args: {
    categoryList: [FOOD, TRAVEL, PETS, HOME],
    currency: 'UAH',
    period: '2027-01',
    locale: 'en',
  },
  decorators: [
    (Story) => (
      <NextIntlClientProvider locale="en" messages={MESSAGES}>
        <div style={{ width: 'min(640px, calc(100vw - 32px))' }}>
          <Story />
        </div>
      </NextIntlClientProvider>
    ),
  ],
} satisfies Meta<typeof CategoryTotalList>;

export default meta;

type Story = StoryObj<typeof meta>;

export const WithoutSubcategories: Story = {};

export const WithSubcategories: Story = {
  args: { categoryList: [FOOD, CAFE, TRAVEL, HOTELS, PETS, HOME] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByRole('button', { name: /^Food .*left of/u })).toBeVisible();
    await expect(canvas.getByRole('button', { name: /^Travel .*over the limit/u })).toBeVisible();
  },
};

export const LargestAmounts: Story = {
  args: {
    categoryList: [
      {
        ...TRAVEL,
        total: '1999999999999.98',
        monthlyLimit: {
          amount: LARGEST_AMOUNT,
          currency: 'UAH',
          comparison: { result: 'over', amount: LARGEST_AMOUNT },
        },
      },
      HOTELS,
      HOME,
    ],
  },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};
