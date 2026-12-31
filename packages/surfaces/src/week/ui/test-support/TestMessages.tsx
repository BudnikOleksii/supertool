import type { FC, PropsWithChildren } from 'react';

import { NextIntlClientProvider } from 'next-intl';

const MESSAGES = {
  weekSurface: { title: 'Week' },
  diaryWeek: {
    range: '{from} – {to}',
    calories: '{calories, number} kcal',
    navigation: {
      label: 'Week',
      previous: 'Previous week',
      next: 'Next week',
      current: 'This week',
    },
    state: {
      notRecorded: 'Not recorded',
      inProgress: 'In progress',
      within: 'Within the limit',
      over: 'Over the limit by {calories, number} kcal',
      none: 'No limit',
    },
    error: {
      title: 'The week could not be loaded',
      description: 'Something went wrong. Please try again.',
    },
  },
};

export const TestMessages: FC<PropsWithChildren> = ({ children }) => (
  <NextIntlClientProvider locale="en" timeZone="UTC" messages={MESSAGES}>
    {children}
  </NextIntlClientProvider>
);
