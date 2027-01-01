import type { FC, PropsWithChildren } from 'react';

import { NextIntlClientProvider } from 'next-intl';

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

export const TestMessages: FC<PropsWithChildren> = ({ children }) => (
  <NextIntlClientProvider locale="en" messages={MESSAGES}>
    {children}
  </NextIntlClientProvider>
);
