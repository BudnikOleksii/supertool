import type { FC, PropsWithChildren } from 'react';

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
      unknownCategoryLabel: 'Unknown category',
      parentLockedMessage: 'A category with subcategories cannot move.',
      monthlyLimitLabel: 'Monthly limit',
      monthlyLimitHelp: 'Only expenses in {currency} count towards this limit.',
      monthlyLimitOtherCurrency:
        'The saved limit is in {storedCurrency}. A changed amount will be saved in {defaultCurrency}.',
      monthlyLimitNoCurrency: 'To set a limit, choose a default currency in the settings.',
      monthlyLimitRemoved:
        'The monthly limit of this category will be removed when you save: a subcategory cannot have a limit.',
      submitCreate: 'Create category',
      submitSave: 'Save changes',
      cancel: 'Cancel',
      errors: {
        nameRequired: 'Enter a category name.',
        nameTooLong: 'Use at most {maxLength} characters.',
        monthlyLimitInvalid: 'Enter a correct amount.',
        LIMIT_CURRENCY_NOT_DEFAULT: 'The currency has changed. Reload the page.',
        UNPROCESSABLE_ENTITY: 'This parent cannot be used.',
        CONFLICT: 'The name is taken.',
        UNKNOWN: 'Something went wrong.',
      },
    },
    delete: {
      title: 'Delete category',
      description: 'Delete “{name}”? This action cannot be undone.',
      reassignDescription: '“{name}” still has linked items.',
      reassignTransactionsLabel: 'Move transactions and recurring transactions to',
      reassignTransactionsPlaceholder: 'Select a category',
      reassignChildrenLabel: 'Move subcategories to',
      reassignChildrenTopLevel: 'Top level (no parent)',
      confirm: 'Delete',
      cancel: 'Cancel',
      errors: {
        reassignTransactionsRequired:
          'Choose where to move the transactions and recurring transactions.',
        reassignChildrenRequired: 'Choose where to move the subcategories.',
        reassignTargetRejected: 'The items cannot be moved this way.',
        UNPROCESSABLE_ENTITY: 'This category has linked items.',
        SUBCATEGORY_NAME_TAKEN: 'A subcategory has a name that is taken there.',
        UNKNOWN: 'Something went wrong.',
      },
    },
  },
  session: { expired: 'The session is over. <link>Sign in</link> again.' },
};

export const TestMessages: FC<PropsWithChildren> = ({ children }) => (
  <NextIntlClientProvider locale="en" messages={MESSAGES}>
    {children}
  </NextIntlClientProvider>
);
