import { addCalendarDays } from '@supertool/core/src/primitives/date/add-calendar-days';

import type { RecurrenceRule } from './find-next-recurring-date';

import { findNextRecurringDate } from './find-next-recurring-date';

interface FindDueDateListInput extends RecurrenceRule {
  fromDate: string;
  today: string;
}

export const findDueDateList = ({ today, ...input }: FindDueDateListInput): string[] => {
  const dueDateList: string[] = [];
  let date = findNextRecurringDate(input);

  while (date !== null && date <= today) {
    dueDateList.push(date);
    date = findNextRecurringDate({ ...input, fromDate: addCalendarDays(date, 1) });
  }

  return dueDateList;
};
