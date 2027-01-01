import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ComponentProps } from 'react';

import { NextIntlClientProvider } from 'next-intl';
import { expect, fn, userEvent, within } from 'storybook/test';

import { CategoryTree } from '@supertool/features/src/categories-manage/ui/CategoryTree';

import { getRequiredElement } from '../get-required-element';

type CategoryTreeProps = ComponentProps<typeof CategoryTree>;
type Category = CategoryTreeProps['categoryList'][number];

const MESSAGES = {
  categoriesManage: {
    editButton: 'Edit',
    deleteButton: 'Delete',
    incomeType: 'Income',
    expenseType: 'Expense',
    emptyTitle: 'No categories yet',
    emptyDescription: 'Create your first category to start organizing your money.',
    noSubcategories: 'No subcategories',
    delete: {
      title: 'Delete category',
      description: 'Delete “{name}”? This action cannot be undone.',
      confirm: 'Delete',
      cancel: 'Cancel',
    },
  },
};

const TIMESTAMP = '2026-01-01T00:00:00.000Z';
const LONG_NAME = 'Programming and consulting';
const LONG_SUBCATEGORY_NAME = 'Workshops and conference talks';

const buildCategory = (override: Pick<Category, 'id' | 'name'> & Partial<Category>): Category => ({
  type: 'expense',
  parentId: null,
  monthlyLimit: null,
  createdAt: TIMESTAMP,
  updatedAt: TIMESTAMP,
  ...override,
});

const SHORT_NAME_LIST: Category[] = [
  buildCategory({ id: 'food', name: 'Food' }),
  buildCategory({ id: 'tea', name: 'Tea', parentId: 'food' }),
  buildCategory({ id: 'salary', name: 'Salary', type: 'income' }),
];

const LONG_NAME_LIST: Category[] = [
  buildCategory({ id: 'programming', name: LONG_NAME, type: 'income' }),
  buildCategory({
    id: 'workshops',
    name: LONG_SUBCATEGORY_NAME,
    type: 'income',
    parentId: 'programming',
  }),
  buildCategory({ id: 'tips', name: 'Tips', type: 'income', parentId: 'programming' }),
  buildCategory({ id: 'food', name: 'Food' }),
];

const meta = {
  title: 'Features/CategoryTree',
  component: CategoryTree,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  args: {
    categoryList: SHORT_NAME_LIST,
    deleteAction: fn<CategoryTreeProps['deleteAction']>(),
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
} satisfies Meta<typeof CategoryTree>;

export default meta;

type Story = StoryObj<typeof meta>;

export const ShortNames: Story = {};

export const LongNames: Story = {
  args: { categoryList: LONG_NAME_LIST },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.click(canvas.getByRole('button', { name: `${LONG_NAME} Income` }));

    const name = await canvas.findByText(LONG_SUBCATEGORY_NAME);
    const editLink = getRequiredElement(canvasElement, 'li a');

    await expect(editLink.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      name.getBoundingClientRect().bottom,
    );
  },
};

export const NoCategories: Story = {
  args: { categoryList: [] },
};
