import { formatUtcMsAsCalendarDate, parseCalendarDateToUtcMs } from './calendar-date';

const NEXT_MONTH_OFFSET = 1;
const LAST_DAY_OF_PREVIOUS_MONTH = 0;

export const addCalendarMonths = (date: string, monthCount: number): string => {
  const start = new Date(parseCalendarDateToUtcMs(date));
  const year = start.getUTCFullYear();
  const monthIndex = start.getUTCMonth() + monthCount;
  const lastDayOfMonth = new Date(
    Date.UTC(year, monthIndex + NEXT_MONTH_OFFSET, LAST_DAY_OF_PREVIOUS_MONTH),
  ).getUTCDate();
  const day = Math.min(start.getUTCDate(), lastDayOfMonth);

  return formatUtcMsAsCalendarDate(Date.UTC(year, monthIndex, day));
};
