import type { FC, PropsWithChildren } from 'react';

import { NextIntlClientProvider } from 'next-intl';

const MESSAGES = {
  recurringTransactionsList: {
    type: { income: 'Income', expense: 'Expense' },
    status: { active: 'Active', paused: 'Paused', finished: 'Finished' },
    interval: {
      day: '{step, plural, =1 {daily} other {every # days}}',
      week: '{step, plural, =1 {weekly} other {every # weeks}}',
      month: '{step, plural, =1 {monthly} other {every # months}}',
      year: '{step, plural, =1 {yearly} other {every # years}}',
    },
    nextDate: 'Next date: {date}',
    endDate: 'Ends: {date}',
    edit: 'Edit',
    filter: { label: 'Filter by status', all: 'All statuses' },
    empty: { title: 'Nothing repeats yet', description: 'What they are for' },
    noMatches: { title: 'None has this status', description: 'Choose another status' },
    error: { title: 'The list could not be loaded', description: 'Try again' },
  },
};

export const TestMessages: FC<PropsWithChildren> = ({ children }) => (
  <NextIntlClientProvider locale="en" messages={MESSAGES}>
    {children}
  </NextIntlClientProvider>
);
