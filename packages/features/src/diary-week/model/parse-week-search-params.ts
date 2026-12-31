import { checkIsCalendarDate } from '@supertool/core/src/primitives/date/calendar-date';
import { normalizeSearchParam } from '@supertool/core/src/primitives/search-params/normalize-search-param';

import { WEEK_SEARCH_PARAM } from './search-params';

type RawSearchParams = Record<string, string | string[] | undefined>;

export const parseWeekSearchParams = (searchParams: RawSearchParams): string | undefined => {
  const date = normalizeSearchParam(searchParams[WEEK_SEARCH_PARAM]);

  return date !== undefined && checkIsCalendarDate(date) ? date : undefined;
};
