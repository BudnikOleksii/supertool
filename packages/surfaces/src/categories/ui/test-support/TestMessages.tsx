import type { FC, PropsWithChildren } from 'react';

import { NextIntlClientProvider } from 'next-intl';

const MESSAGES = {
  categoriesSurface: {
    list: {
      title: 'Categories',
      description: 'Organize your categories.',
      createButton: 'New category',
    },
    new: { title: 'Add a category' },
    edit: { title: 'Edit category' },
    form: {
      backToCategories: 'Back to categories',
      errors: { UNKNOWN: 'The categories cannot be read.' },
    },
  },
  categoriesManage: {
    editButton: 'Edit',
    deleteButton: 'Delete',
    incomeType: 'Income',
    expenseType: 'Expense',
    noSubcategories: 'No subcategories',
    form: {
      nameLabel: 'Name',
      namePlaceholder: 'e.g. Groceries',
      typeLabel: 'Type',
      parentLabel: 'Parent category',
      parentPlaceholder: 'Select a parent category',
      parentSearchLabel: 'Search categories',
      parentEmptyMessage: 'No matching categories',
      monthlyLimitLabel: 'Monthly limit',
      monthlyLimitHelp: 'Only expenses in {currency} count towards this limit.',
      monthlyLimitOtherCurrency:
        'The saved limit is in {storedCurrency}. A changed amount will be saved in {defaultCurrency}.',
      submitCreate: 'Create category',
      submitSave: 'Save changes',
      cancel: 'Cancel',
    },
    delete: {
      title: 'Delete category',
      description: 'Delete “{name}”?',
      reassignChildrenTopLevel: 'Top level (no parent)',
      confirm: 'Confirm the delete',
      cancel: 'Cancel',
    },
  },
};

export const TestMessages: FC<PropsWithChildren> = ({ children }) => (
  <NextIntlClientProvider locale="en" messages={MESSAGES}>
    {children}
  </NextIntlClientProvider>
);
