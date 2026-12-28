import { addCalendarDays } from '@supertool/core/src/primitives/date/add-calendar-days';
import { addCalendarMonths } from '@supertool/core/src/primitives/date/add-calendar-months';
import { getInclusiveDaySpan } from '@supertool/core/src/primitives/date/calendar-date';

import type { RecurrenceInterval } from '../../database/schemas/enums';

interface FindNextRecurringDateInput {
  startDate: string;
  interval: RecurrenceInterval;
  step: number;
  endDate: string | null;
  today: string;
}

interface RhythmInput {
  startDate: string;
  today: string;
  length: number;
}

const DAYS_PER_WEEK = 7;
const MONTHS_PER_YEAR = 12;

const getMonthNumber = (date: string): number => {
  const [year = 0, month = 0] = date.split('-').map(Number);

  return year * MONTHS_PER_YEAR + month;
};

const findDateByDays = ({ startDate, today, length }: RhythmInput): string => {
  const passedDayCount = getInclusiveDaySpan(startDate, today) - 1;

  return addCalendarDays(startDate, Math.ceil(passedDayCount / length) * length);
};

const findDateByMonths = ({ startDate, today, length }: RhythmInput): string => {
  const passedMonthCount = getMonthNumber(today) - getMonthNumber(startDate);
  const wholeStepMonthCount = Math.floor(passedMonthCount / length) * length;
  const candidate = addCalendarMonths(startDate, wholeStepMonthCount);

  return candidate < today ? addCalendarMonths(startDate, wholeStepMonthCount + length) : candidate;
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
  today,
}: FindNextRecurringDateInput): string | null => {
  const { findDate, unitLength } = RHYTHM_BY_INTERVAL[interval];
  const nextDate =
    startDate >= today ? startDate : findDate({ startDate, today, length: unitLength * step });

  return endDate !== null && nextDate > endDate ? null : nextDate;
};
