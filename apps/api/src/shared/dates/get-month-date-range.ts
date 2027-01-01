import { addCalendarDays } from '@supertool/core/src/primitives/date/add-calendar-days';
import { addCalendarMonths } from '@supertool/core/src/primitives/date/add-calendar-months';

interface MonthDateRange {
  dateFrom: string;
  dateTo: string;
}

const MONTH_START_INDEX = 0;
const MONTH_LENGTH = 'YYYY-MM'.length;
const ONE_MONTH = 1;
const PREVIOUS_DAY = -1;

export const getMonthDateRange = (date: string): MonthDateRange => {
  const dateFrom = `${date.slice(MONTH_START_INDEX, MONTH_LENGTH)}-01`;

  return {
    dateFrom,
    dateTo: addCalendarDays(addCalendarMonths(dateFrom, ONE_MONTH), PREVIOUS_DAY),
  };
};
