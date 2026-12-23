import type { RenderResult } from '@testing-library/react';
import type { ReactNode } from 'react';

import { render } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';

const MESSAGES = {
  categoriesManage: {
    editButton: 'Edit',
    deleteButton: 'Delete',
    incomeType: 'Income',
    expenseType: 'Expense',
    emptyTitle: 'No categories yet',
    emptyDescription: 'Create your first category.',
    noSubcategories: 'No subcategories',
    form: {
      nameLabel: 'Name',
      namePlaceholder: 'e.g. Groceries',
      typeLabel: 'Type',
      parentLabel: 'Parent category',
      parentPlaceholder: 'Select a parent category',
      parentSearchLabel: 'Search categories',
      parentEmptyMessage: 'No matching categories',
      parentLockedMessage: 'A category with subcategories cannot move.',
      submitCreate: 'Create category',
      submitSave: 'Save changes',
      cancel: 'Cancel',
      errors: {
        nameRequired: 'Enter a category name.',
        nameTooLong: 'Use at most {maxLength} characters.',
        UNPROCESSABLE_ENTITY: 'This parent cannot be used.',
        CONFLICT: 'The name is taken.',
        UNKNOWN: 'Something went wrong.',
      },
    },
    delete: {
      title: 'Delete category',
      description: 'Delete “{name}”? This action cannot be undone.',
      reassignDescription: '“{name}” still has linked items.',
      reassignTransactionsLabel: 'Move transactions to',
      reassignTransactionsPlaceholder: 'Select a category',
      reassignChildrenLabel: 'Move subcategories to',
      reassignChildrenTopLevel: 'Top level (no parent)',
      confirm: 'Delete',
      cancel: 'Cancel',
      errors: {
        reassignTransactionsRequired: 'Choose where to move the transactions.',
        reassignChildrenRequired: 'Choose where to move the subcategories.',
        UNPROCESSABLE_ENTITY: 'This category has linked items.',
        UNKNOWN: 'Something went wrong.',
      },
    },
  },
  session: { expired: 'The session is over. <link>Sign in</link> again.' },
};

export const renderWithMessages = (ui: ReactNode): RenderResult =>
  render(ui, {
    wrapper: ({ children }) => (
      <NextIntlClientProvider locale="en" messages={MESSAGES}>
        {children}
      </NextIntlClientProvider>
    ),
  });
