import { addCalendarDays } from '@supertool/core/src/primitives/date/add-calendar-days';
import { addCalendarMonths } from '@supertool/core/src/primitives/date/add-calendar-months';
import { getInclusiveDaySpan } from '@supertool/core/src/primitives/date/calendar-date';

import type { RecurrenceInterval } from '../../database/schemas/enums';

export interface RecurrenceRule {
  startDate: string;
  interval: RecurrenceInterval;
  step: number;
  endDate: string | null;
}

interface FindNextRecurringDateInput extends RecurrenceRule {
  fromDate: string;
}

interface RhythmInput {
  startDate: string;
  fromDate: string;
  length: number;
}

interface LastDateInput {
  startDate: string;
  endDate: string;
  length: number;
}

const DAYS_PER_WEEK = 7;
const MONTHS_PER_YEAR = 12;

const getMonthNumber = (date: string): number => {
  const [year = 0, month = 0] = date.split('-').map(Number);

  return year * MONTHS_PER_YEAR + month;
};

const getPassedDayCount = (startDate: string, date: string): number =>
  getInclusiveDaySpan(startDate, date) - 1;

const getWholeStepMonthCount = (startDate: string, date: string, length: number): number =>
  Math.floor((getMonthNumber(date) - getMonthNumber(startDate)) / length) * length;

const findDateByDays = ({ startDate, fromDate, length }: RhythmInput): string =>
  addCalendarDays(startDate, Math.ceil(getPassedDayCount(startDate, fromDate) / length) * length);

const findLastDateByDays = ({ startDate, endDate, length }: LastDateInput): string =>
  addCalendarDays(startDate, Math.floor(getPassedDayCount(startDate, endDate) / length) * length);

const findDateByMonths = ({ startDate, fromDate, length }: RhythmInput): string => {
  const wholeStepMonthCount = getWholeStepMonthCount(startDate, fromDate, length);
  const candidate = addCalendarMonths(startDate, wholeStepMonthCount);

  return candidate < fromDate
    ? addCalendarMonths(startDate, wholeStepMonthCount + length)
    : candidate;
};

const findLastDateByMonths = ({ startDate, endDate, length }: LastDateInput): string => {
  const wholeStepMonthCount = getWholeStepMonthCount(startDate, endDate, length);
  const candidate = addCalendarMonths(startDate, wholeStepMonthCount);

  return candidate > endDate
    ? addCalendarMonths(startDate, wholeStepMonthCount - length)
    : candidate;
};

const DAY_RHYTHM = { findDate: findDateByDays, findLastDate: findLastDateByDays };
const MONTH_RHYTHM = { findDate: findDateByMonths, findLastDate: findLastDateByMonths };

const RHYTHM_BY_INTERVAL: Record<
  RecurrenceInterval,
  {
    findDate: (input: RhythmInput) => string;
    findLastDate: (input: LastDateInput) => string;
    unitLength: number;
  }
> = {
  day: { ...DAY_RHYTHM, unitLength: 1 },
  week: { ...DAY_RHYTHM, unitLength: DAYS_PER_WEEK },
  month: { ...MONTH_RHYTHM, unitLength: 1 },
  year: { ...MONTH_RHYTHM, unitLength: MONTHS_PER_YEAR },
};

export const findNextRecurringDate = ({
  startDate,
  interval,
  step,
  endDate,
  fromDate,
}: FindNextRecurringDateInput): string | null => {
  const { findDate, unitLength } = RHYTHM_BY_INTERVAL[interval];
  const nextDate =
    startDate >= fromDate
      ? startDate
      : findDate({ startDate, fromDate, length: unitLength * step });

  return endDate !== null && nextDate > endDate ? null : nextDate;
};

export const findLastRecurringDate = ({
  startDate,
  interval,
  step,
  endDate,
}: RecurrenceRule): string | null => {
  const { findLastDate, unitLength } = RHYTHM_BY_INTERVAL[interval];

  return endDate === null ? null : findLastDate({ startDate, endDate, length: unitLength * step });
};
