import type { FC, PropsWithChildren } from 'react';

import { NextIntlClientProvider } from 'next-intl';

const MESSAGES = {
  diarySurface: { title: 'Diary' },
  diaryManage: {
    today: 'Today, {date}',
    unnamed: 'Food without a name',
    calories: '{calories, number} kcal',
    quantity: {
      portion: '{quantity, plural, one {# portion} other {# portions}}',
      hundredGrams: '{quantity, number} g',
    },
    actions: {
      edit: 'Edit “{name}”',
      delete: 'Delete “{name}”',
    },
    navigation: {
      label: 'Day',
      previous: 'Previous day',
      date: 'Date',
      next: 'Next day',
      today: 'Today',
    },
    empty: {
      title: 'Nothing recorded yet',
      description: 'Type the calories of what you ate and press Enter.',
    },
    error: {
      title: 'The day could not be loaded',
      description: 'Something went wrong. Please try again.',
    },
    form: {
      recordTitle: 'Record food',
      record: 'Record',
      caloriesLabel: 'Calories, kcal',
      caloriesPlaceholder: 'e.g. 250',
      nameLabel: 'Name (optional)',
      namePlaceholder: 'e.g. Apple',
      quantityLabel: {
        portion: 'Portions',
        hundredGrams: 'Grams',
      },
      editTitle: 'Edit entry',
      close: 'Close',
      cancel: 'Cancel',
      save: 'Save',
    },
    delete: {
      title: 'Delete entry?',
      description: '“{name}” will be removed from this day. This action cannot be undone.',
      confirm: 'Delete',
      cancel: 'Cancel',
    },
    errors: {
      nameTooLong: 'Use at most {maxLength} characters.',
      caloriesRequired: 'Enter the calories.',
      caloriesInvalid: 'Enter a whole number from {min, number} to {max, number}.',
      quantityRequired: {
        portion: 'Enter the number of portions.',
        hundredGrams: 'Enter the grams.',
      },
      quantityInvalid: {
        portion: 'Enter a number more than 0 and at most {max, number}, with at most two decimals.',
        hundredGrams: 'Enter a whole number from {min, number} to {max, number}.',
      },
      NOT_FOUND: 'This entry no longer exists.',
      VALIDATION_ERROR: 'Check the values and try again.',
      UNKNOWN: 'Something went wrong. Please try again.',
    },
  },
  session: { expired: 'The session is over. <link>Sign in</link> again.' },
};

export const TestMessages: FC<PropsWithChildren> = ({ children }) => (
  <NextIntlClientProvider locale="en" timeZone="UTC" messages={MESSAGES}>
    {children}
  </NextIntlClientProvider>
);
