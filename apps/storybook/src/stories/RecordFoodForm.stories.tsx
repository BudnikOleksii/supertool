import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ComponentProps } from 'react';

import { NextIntlClientProvider } from 'next-intl';
import { expect, fn, userEvent, within } from 'storybook/test';

import { RecordFoodForm } from '@supertool/features/src/diary-manage/ui/RecordFoodForm';

type RecordAction = ComponentProps<typeof RecordFoodForm>['recordAction'];

const MESSAGES = {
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

const meta = {
  title: 'Features/RecordFoodForm',
  component: RecordFoodForm,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  args: {
    shownDay: { date: '2026-12-31', isInAddress: false },
    recordAction: fn<RecordAction>(async () => ({ status: 'success', isDayOver: false })),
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
    await expect(args.recordAction).not.toHaveBeenCalled();
  },
};

export const FailedSave: Story = {
  args: { recordAction: fn<RecordAction>(async () => ({ status: 'error', code: 'UNKNOWN' })) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.type(canvas.getByLabelText('Calories, kcal'), '80{Enter}');

    await canvas.findByText('Something went wrong. Please try again.');
    await expect(canvas.getByLabelText('Calories, kcal')).toHaveValue('80');
  },
};
