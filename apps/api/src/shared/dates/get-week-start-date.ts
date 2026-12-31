import { addCalendarDays } from '@supertool/core/src/primitives/date/add-calendar-days';
import { parseCalendarDateToUtcMs } from '@supertool/core/src/primitives/date/calendar-date';

const DAYS_PER_WEEK = 7;
const DAYS_FROM_MONDAY_TO_SUNDAY = 6;

export const getWeekStartDate = (date: string): string => {
  const weekday = new Date(parseCalendarDateToUtcMs(date)).getUTCDay();
  const daysAfterMonday = (weekday + DAYS_FROM_MONDAY_TO_SUNDAY) % DAYS_PER_WEEK;

  return addCalendarDays(date, -daysAfterMonday);
};
