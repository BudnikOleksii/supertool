import {
  formatUtcMsAsCalendarDate,
  MILLISECONDS_PER_DAY,
  parseCalendarDateToUtcMs,
} from './calendar-date';

export const addCalendarDays = (date: string, dayCount: number): string =>
  formatUtcMsAsCalendarDate(parseCalendarDateToUtcMs(date) + dayCount * MILLISECONDS_PER_DAY);
