import type { RecurrenceInterval } from '@supertool/core/src/api-contract/types.gen';

export const RECURRENCE_INTERVAL = {
  day: 'day',
  week: 'week',
  month: 'month',
  year: 'year',
} as const satisfies { [Interval in RecurrenceInterval]: Interval };

export const RECURRENCE_INTERVAL_LIST = Object.values(RECURRENCE_INTERVAL);
