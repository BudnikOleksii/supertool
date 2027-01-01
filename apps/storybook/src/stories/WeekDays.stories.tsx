import type { Meta, StoryObj } from '@storybook/react-vite';

import { NextIntlClientProvider } from 'next-intl';

import { WeekDays } from '@supertool/features/src/diary-week/ui/WeekDays';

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

const OPEN_DAY = { isToday: false, isOpen: true, dailyLimit: 1800 };
const CLOSED_DAY = { ...OPEN_DAY, isOpen: false, entryCount: 0, calories: 0 };
const DAY_LIST = [
  { ...OPEN_DAY, date: '2026-12-28', entryCount: 1, calories: 900, dailyLimit: null },
  { ...OPEN_DAY, date: '2026-12-29', entryCount: 0, calories: 0, dailyLimit: 2000 },
  { ...OPEN_DAY, date: '2026-12-30', entryCount: 2, calories: 2000, dailyLimit: 2000 },
  { ...OPEN_DAY, date: '2026-12-31', entryCount: 2, calories: 2150, dailyLimit: 2000 },
  { ...OPEN_DAY, date: '2027-01-01', isToday: true, entryCount: 1, calories: 1900 },
  { ...CLOSED_DAY, date: '2027-01-02' },
  { ...CLOSED_DAY, date: '2027-01-03' },
];

const meta = {
  title: 'Features/WeekDays',
  component: WeekDays,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  args: { dayList: DAY_LIST },
  decorators: [
    (Story) => (
      <NextIntlClientProvider locale="en" timeZone="UTC" messages={MESSAGES}>
        <div style={{ width: 'min(480px, calc(100vw - 32px))' }}>
          <Story />
        </div>
      </NextIntlClientProvider>
    ),
  ],
} satisfies Meta<typeof WeekDays>;

export default meta;

type Story = StoryObj<typeof meta>;

export const EveryState: Story = {};
