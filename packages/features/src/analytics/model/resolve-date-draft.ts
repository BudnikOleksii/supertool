import { checkIsCalendarDate } from '@supertool/core/src/primitives/date/calendar-date';

interface DateDraft {
  value: string;
  isPartial: boolean;
  min: string;
  max: string;
}

type DateDraftOutcome = 'apply' | 'reset' | 'wait';

const EMPTY_VALUE = '';

export const resolveDateDraft = ({ value, isPartial, min, max }: DateDraft): DateDraftOutcome => {
  if (value === EMPTY_VALUE) {
    return isPartial ? 'wait' : 'reset';
  }

  return checkIsCalendarDate(value) && value >= min && value <= max ? 'apply' : 'wait';
};
