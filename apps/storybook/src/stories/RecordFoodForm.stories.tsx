import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ComponentProps } from 'react';

import { NextIntlClientProvider } from 'next-intl';
import { expect, fn, screen, userEvent, within } from 'storybook/test';

import { RecordFoodForm } from '@supertool/features/src/diary-manage/ui/RecordFoodForm';

type Props = ComponentProps<typeof RecordFoodForm>;
type RecordAction = Props['recordFoodAction'];

const TIMESTAMP = '2026-12-31T00:00:00.000Z';
const SOUP: Props['dishList'][number] = {
  id: 'soup',
  name: 'Soup',
  measure: 'portion',
  calories: 125,
  recipeId: null,
  areCaloriesFromRecipe: false,
  isIngredient: false,
  createdAt: TIMESTAMP,
  updatedAt: TIMESTAMP,
};
const DISH_LIST: Props['dishList'] = [
  SOUP,
  { ...SOUP, id: 'rice', name: 'Rice', measure: 'hundredGrams', calories: 85 },
  {
    ...SOUP,
    id: 'oatmeal',
    name: 'Oatmeal with blueberries, walnuts, honey and a spoon of peanut butter',
    calories: 480,
  },
];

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

const meta = {
  title: 'Features/RecordFoodForm',
  component: RecordFoodForm,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  args: {
    shownDay: { date: '2026-12-31', isInAddress: false },
    dishList: [],
    recordFoodAction: fn<RecordAction>(async () => ({ status: 'success', isDayOver: false })),
    recordDishAction: fn<Props['recordDishAction']>(async () => ({
      status: 'success',
      isDayOver: false,
    })),
    recordNewDishAction: fn<Props['recordNewDishAction']>(async () => ({
      status: 'success',
      isDayOver: false,
    })),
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
} satisfies Meta<typeof RecordFoodForm>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WrongValue: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.type(canvas.getByLabelText('Calories, kcal'), '10001{Enter}');

    await canvas.findByText('Enter a whole number from 0 to 10,000.');
    await expect(args.recordFoodAction).not.toHaveBeenCalled();
  },
};

export const FailedSave: Story = {
  args: { recordFoodAction: fn<RecordAction>(async () => ({ status: 'error', code: 'UNKNOWN' })) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.type(canvas.getByLabelText('Calories, kcal'), '80{Enter}');

    await canvas.findByText('Something went wrong. Please try again.');
    await expect(canvas.getByLabelText('Calories, kcal')).toHaveValue('80');
  },
};

export const ChosenDish: Story = {
  args: { dishList: DISH_LIST },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.click(canvas.getByRole('combobox'));
    await userEvent.click(await screen.findByRole('option', { name: 'Rice 85 kcal per 100 g' }));
    await userEvent.type(await canvas.findByLabelText('Grams'), '150');

    await canvas.findByText('This is 128 kcal');
  },
};

export const OnlyDishStored: Story = {
  args: {
    recordNewDishAction: fn<Props['recordNewDishAction']>(async () => ({
      status: 'error',
      code: 'UNKNOWN',
      storedDish: SOUP,
    })),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.click(canvas.getByRole('radio', { name: 'New dish' }));
    await userEvent.type(canvas.getByLabelText('Name of the dish'), 'Soup');
    await userEvent.type(canvas.getByLabelText('Calories per portion, kcal'), '125{Enter}');

    await canvas.findByText(/^The dish is saved, but not recorded/u);
    await expect(canvas.getByRole('combobox')).toHaveAccessibleName(
      'Dish, Soup · 125 kcal per portion',
    );
  },
};
