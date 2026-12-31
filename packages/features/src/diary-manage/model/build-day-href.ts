import { ROUTES } from '@supertool/config/src/routes/routes';

import { DATE_SEARCH_PARAM } from './search-params';

interface DayHref {
  pathname: typeof ROUTES.diary;
  query: Record<string, string>;
}

export const buildDayHref = (date: string): DayHref => ({
  pathname: ROUTES.diary,
  query: { [DATE_SEARCH_PARAM]: date },
});
