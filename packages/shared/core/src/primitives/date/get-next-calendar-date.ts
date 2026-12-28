import { addCalendarDays } from './add-calendar-days';

const DAY_STEP = 1;

export const getNextCalendarDate = (date: string): string => addCalendarDays(date, DAY_STEP);
