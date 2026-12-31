import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ComponentProps } from 'react';

import { NextIntlClientProvider } from 'next-intl';
import { expect, fn, screen, userEvent, within } from 'storybook/test';

import { DailyLimitButton } from '@supertool/features/src/diary-manage/ui/DailyLimitButton';

type SetLimitAction = ComponentProps<typeof DailyLimitButton>['setLimitAction'];

const MESSAGES = {
  diaryManage: {
    limit: {
      set: 'Set a daily limit',
      change: 'Change the daily limit',
      description: 'The limit applies from today on. The days before today keep theirs.',
      label: 'Limit for a day, kcal',
    },
    form: { close: 'Close', cancel: 'Cancel', save: 'Save' },
    errors: {
      limitRequired: 'Enter the limit.',
      caloriesInvalid: 'Enter a whole number from {min, number} to {max, number}.',
    },
  },
};

const meta = {
  title: 'Features/DailyLimitButton',
  component: DailyLimitButton,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  args: {
    dailyLimit: null,
    date: '2026-12-31',
    setLimitAction: fn<SetLimitAction>(async () => ({ status: 'success', isDayOver: false })),
  },
  decorators: [
    (Story) => (
      <NextIntlClientProvider locale="en" messages={MESSAGES}>
        <Story />
      </NextIntlClientProvider>
    ),
  ],
} satisfies Meta<typeof DailyLimitButton>;

export default meta;

type Story = StoryObj<typeof meta>;

export const NoLimit: Story = {};

export const WrongValue: Story = {
  args: { dailyLimit: 2000 },
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button'));
    const field = await screen.findByLabelText('Limit for a day, kcal');
    await userEvent.clear(field);
    await userEvent.type(field, '10001{Enter}');

    await screen.findByText('Enter a whole number from 1 to 10,000.');
    await expect(args.setLimitAction).not.toHaveBeenCalled();
  },
};
