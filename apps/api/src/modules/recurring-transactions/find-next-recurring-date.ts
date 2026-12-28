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

const DAYS_PER_WEEK = 7;
const MONTHS_PER_YEAR = 12;

const getMonthNumber = (date: string): number => {
  const [year = 0, month = 0] = date.split('-').map(Number);

  return year * MONTHS_PER_YEAR + month;
};

const findDateByDays = ({ startDate, fromDate, length }: RhythmInput): string => {
  const passedDayCount = getInclusiveDaySpan(startDate, fromDate) - 1;

  return addCalendarDays(startDate, Math.ceil(passedDayCount / length) * length);
};

const findDateByMonths = ({ startDate, fromDate, length }: RhythmInput): string => {
  const passedMonthCount = getMonthNumber(fromDate) - getMonthNumber(startDate);
  const wholeStepMonthCount = Math.floor(passedMonthCount / length) * length;
  const candidate = addCalendarMonths(startDate, wholeStepMonthCount);

  return candidate < fromDate
    ? addCalendarMonths(startDate, wholeStepMonthCount + length)
    : candidate;
};

const RHYTHM_BY_INTERVAL: Record<
  RecurrenceInterval,
  { findDate: (input: RhythmInput) => string; unitLength: number }
> = {
  day: { findDate: findDateByDays, unitLength: 1 },
  week: { findDate: findDateByDays, unitLength: DAYS_PER_WEEK },
  month: { findDate: findDateByMonths, unitLength: 1 },
  year: { findDate: findDateByMonths, unitLength: MONTHS_PER_YEAR },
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
