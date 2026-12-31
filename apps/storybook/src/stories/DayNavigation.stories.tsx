import type { Meta, StoryObj } from '@storybook/react-vite';

import { NextIntlClientProvider } from 'next-intl';

import { DayNavigation } from '@supertool/features/src/diary-manage/ui/DayNavigation';

const MESSAGES = {
  diaryManage: {
    today: 'Today, {date}',
    unnamed: 'Food without a name',
    calories: '{calories, number} kcal',
    quantity: {
      portion: '{quantity, plural, one {# portion} other {# portions}}',
      hundredGrams: '{quantity, number} g',
    },
    actions: { edit: 'Edit “{name}”', delete: 'Delete “{name}”' },
    navigation: {
      label: 'Day',
      previous: 'Previous day',
      date: 'Date',
      next: 'Next day',
      today: 'Today',
    },
    empty: {
      title: 'Nothing recorded yet',
      description: 'Record a dish, a new one or one from your list, or only the calories.',
    },
    error: {
      title: 'The day could not be loaded',
      description: 'Something went wrong. Please try again.',
    },
    form: {
      recordTitle: 'Record food',
      way: { dish: 'Dish', newDish: 'New dish', food: 'Calories' },
      wayLabel: 'What to record',
      dishLabel: 'Dish',
      dishPlaceholder: 'Choose a dish',
      dishSearch: 'Search dishes by name',
      dishNoMatches: 'No dishes found',
      dishCalories: {
        portion: '{calories, number} kcal per portion',
        hundredGrams: '{calories, number} kcal per 100 g',
      },
      newDishNameLabel: 'Name of the dish',
      newDishNamePlaceholder: 'e.g. Borscht',
      measureLabel: 'Measure',
      measure: { portion: 'Per portion', hundredGrams: 'Per 100 g' },
      newDishCaloriesLabel: {
        portion: 'Calories per portion, kcal',
        hundredGrams: 'Calories per 100 g, kcal',
      },
      preview: 'This is {calories, number} kcal',
      record: 'Record',
      caloriesLabel: 'Calories, kcal',
      caloriesPlaceholder: 'e.g. 250',
      nameLabel: 'Name (optional)',
      namePlaceholder: 'e.g. Apple',
      quantityLabel: { portion: 'Portions', hundredGrams: 'Grams' },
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
      nameRequired: 'Enter a name.',
      dishRequired: 'Choose a dish.',
      dishNotFound: 'This dish no longer exists.',
      dishStored:
        'The dish is saved, but not recorded in the diary yet. Press “Record” to try again.',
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
};

const meta = {
  title: 'Features/DayNavigation',
  component: DayNavigation,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  args: { date: '2026-12-31', todayDate: '2026-12-31' },
  decorators: [
    (Story) => (
      <NextIntlClientProvider locale="en" messages={MESSAGES}>
        <div style={{ width: 'min(480px, calc(100vw - 32px))' }}>
          <Story />
        </div>
      </NextIntlClientProvider>
    ),
  ],
} satisfies Meta<typeof DayNavigation>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Today: Story = {};

export const PastDay: Story = { args: { date: '2026-12-24' } };
