import type { FC, PropsWithChildren } from 'react';

import { NextIntlClientProvider } from 'next-intl';

const MESSAGES = {
  recipeDelete: {
    trigger: 'Delete',
    title: 'Delete recipe?',
    description: '“{name}” will be removed from your recipes. This action cannot be undone.',
    confirm: 'Delete',
    cancel: 'Cancel',
    errors: {
      UNKNOWN: 'Something went wrong. Please try again.',
    },
    descriptionWithDish:
      '“{name}” will be removed from your recipes. Its dish stays in your list of dishes. This action cannot be undone.',
  },
  session: { expired: 'The session is over. <link>Sign in</link> again.' },
};

export const TestMessages: FC<PropsWithChildren> = ({ children }) => (
  <NextIntlClientProvider locale="en" messages={MESSAGES}>
    {children}
  </NextIntlClientProvider>
);
