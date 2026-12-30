import type { FC, PropsWithChildren } from 'react';

import { NextIntlClientProvider } from 'next-intl';

const MESSAGES = {
  recurringTransactionForm: {
    typeLabel: 'Type',
    typeIncome: 'Income',
    typeExpense: 'Expense',
    amountLabel: 'Amount',
    amountPlaceholder: '0.00',
    currencyLabel: 'Currency',
    currencyPlaceholder: 'Select a currency',
    currencySearchLabel: 'Search currencies',
    currencyEmptyMessage: 'No currencies found',
    categoryLabel: 'Category',
    noteLabel: 'Note',
    notePlaceholder: 'Optional note',
    startDateLabel: 'Start date',
    startDateHint: 'Nothing is created for past dates.',
    intervalLabel: 'Interval',
    interval: { day: 'Day', week: 'Week', month: 'Month', year: 'Year' },
    stepLabel: 'Repeat every',
    endDateLabel: 'End date',
    editHint: 'Created transactions stay.',
    cancel: 'Cancel',
    submit: 'Add rule',
    save: 'Save changes',
    errors: {
      amountInvalid: 'Enter a positive amount.',
      currencyInvalid: 'Choose a valid currency.',
      categoryRequired: 'Choose a category.',
      dateInvalid: 'Enter a valid date.',
      startDateOutOfRange: 'Enter a date from January 2000.',
      endDateBeforeStart: 'The end is before the start.',
      stepInvalid: 'Enter a whole number.',
      NOT_FOUND: 'It could not be found.',
      NO_DATE_LEFT: 'No date is left.',
      CATEGORY_TYPE_MISMATCH: 'The category has another type.',
      UNKNOWN: 'Something went wrong.',
    },
  },
  category: { picker: { placeholder: 'Select a category' } },
  session: { expired: 'The session is over. <link>Sign in</link> again.' },
};

interface Props extends PropsWithChildren {
  locale?: string;
}

export const TestMessages: FC<Props> = ({ locale = 'en', children }) => (
  <NextIntlClientProvider locale={locale} messages={MESSAGES}>
    {children}
  </NextIntlClientProvider>
);
