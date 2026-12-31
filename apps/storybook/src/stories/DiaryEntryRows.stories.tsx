import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ComponentProps } from 'react';

import { NextIntlClientProvider } from 'next-intl';
import { expect, fn, screen, userEvent, within } from 'storybook/test';

import { DiaryEntryRows } from '@supertool/features/src/diary-manage/ui/DiaryEntryRows';

type DiaryEntryRowsProps = ComponentProps<typeof DiaryEntryRows>;
type DiaryEntry = DiaryEntryRowsProps['entryList'][number];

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
  session: { expired: 'The session is over. <link>Sign in</link> again.' },
};

const DATE = '2026-12-31';
const TIMESTAMP = '2026-12-31T00:00:00.000Z';
const LONG_NAME = 'Oatmeal with blueberries, walnuts, honey and a spoon of peanut butter';

const buildEntry = (override: Partial<DiaryEntry>): DiaryEntry => ({
  id: 'entry',
  date: DATE,
  dishId: null,
  name: null,
  measure: null,
  caloriesPerMeasure: null,
  quantity: null,
  calories: 80,
  createdAt: TIMESTAMP,
  updatedAt: TIMESTAMP,
  ...override,
});

const meta = {
  title: 'Features/DiaryEntryRows',
  component: DiaryEntryRows,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  args: {
    entryList: [
      buildEntry({ id: 'soup', name: 'Soup', measure: 'portion', quantity: 1.5, calories: 375 }),
      buildEntry({
        id: 'rice',
        name: 'Rice',
        measure: 'hundredGrams',
        quantity: 150,
        calories: 195,
      }),
      buildEntry({
        id: 'oatmeal',
        name: LONG_NAME,
        measure: 'portion',
        quantity: 1,
        calories: 1200,
      }),
      buildEntry({ id: 'unnamed' }),
    ],
    shownDay: { date: DATE, isInAddress: false },
    updateAction: fn<DiaryEntryRowsProps['updateAction']>(),
    deleteAction: fn<DiaryEntryRowsProps['deleteAction']>(),
  },
  decorators: [
    (Story) => (
      <NextIntlClientProvider locale="en" messages={MESSAGES}>
        <div style={{ width: 'min(640px, calc(100vw - 32px))' }}>
          <Story />
        </div>
      </NextIntlClientProvider>
    ),
  ],
} satisfies Meta<typeof DiaryEntryRows>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const EditQuantity: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Edit “Soup”' }));

    const dialog = within(await screen.findByRole('dialog', { name: 'Edit entry' }));
    await expect(dialog.getByLabelText('Portions')).toHaveValue('1.5');
  },
};

export const EditFood: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: 'Edit “Food without a name”' }),
    );

    const dialog = within(await screen.findByRole('dialog', { name: 'Edit entry' }));
    await expect(dialog.getByLabelText('Calories, kcal')).toHaveValue('80');
  },
};

export const DeleteDialog: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Delete “Rice”' }));

    await screen.findByRole('alertdialog', { name: 'Delete entry?' });
  },
};
