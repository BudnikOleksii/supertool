import { DIARY_MIN_DATE } from '@supertool/config/src/api-limits/food-diary';
import { checkIsCalendarDate } from '@supertool/core/src/primitives/date/calendar-date';
import { normalizeSearchParam } from '@supertool/core/src/primitives/search-params/normalize-search-param';
import { DATE_SEARCH_PARAM } from '@supertool/entities/src/diary-day/model/search-params';

type RawSearchParams = Record<string, string | string[] | undefined>;

export const parseDiarySearchParams = (searchParams: RawSearchParams): string | undefined => {
  const date = normalizeSearchParam(searchParams[DATE_SEARCH_PARAM]);

  return date !== undefined && checkIsCalendarDate(date) && date >= DIARY_MIN_DATE
    ? date
    : undefined;
};
