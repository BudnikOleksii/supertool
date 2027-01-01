import type { FC, PropsWithChildren } from 'react';

import { NextIntlClientProvider } from 'next-intl';

const MESSAGES = {
  recipesList: {
    addFirst: 'Write the first recipe',
    pagination: { previous: 'Previous page', next: 'Next page', info: 'Page {page} of {total}' },
    empty: {
      title: 'No recipes yet',
      description: 'Write a recipe down with its ingredients and steps, and cook from it later.',
    },
    error: {
      title: 'The recipes could not be loaded',
      description: 'Something went wrong. Please try again.',
    },
  },
};

export const TestMessages: FC<PropsWithChildren> = ({ children }) => (
  <NextIntlClientProvider locale="en" messages={MESSAGES}>
    {children}
  </NextIntlClientProvider>
);
