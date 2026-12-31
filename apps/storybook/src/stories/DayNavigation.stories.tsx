import type { Meta, StoryObj } from '@storybook/react-vite';

import { NextIntlClientProvider } from 'next-intl';

import { DayNavigation } from '@supertool/features/src/diary-manage/ui/DayNavigation';

const MESSAGES = {
  diaryManage: {
    navigation: {
      label: 'Day',
      previous: 'Previous day',
      date: 'Date',
      next: 'Next day',
      today: 'Today',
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
