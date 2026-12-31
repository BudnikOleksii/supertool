import type { Meta, StoryObj } from '@storybook/react-vite';

import { NextIntlClientProvider } from 'next-intl';

import { WeekNavigation } from '@supertool/features/src/diary-week/ui/WeekNavigation';

const MESSAGES = {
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

const meta = {
  title: 'Features/WeekNavigation',
  component: WeekNavigation,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  args: { dateFrom: '2026-12-28', dateTo: '2027-01-03', todayDate: '2026-12-31' },
  decorators: [
    (Story) => (
      <NextIntlClientProvider locale="en" timeZone="UTC" messages={MESSAGES}>
        <div style={{ width: 'min(480px, calc(100vw - 32px))' }}>
          <Story />
        </div>
      </NextIntlClientProvider>
    ),
  ],
} satisfies Meta<typeof WeekNavigation>;

export default meta;

type Story = StoryObj<typeof meta>;

export const CurrentWeek: Story = {};

export const EarlierWeek: Story = {
  args: { dateFrom: '2026-12-21', dateTo: '2026-12-27' },
};
