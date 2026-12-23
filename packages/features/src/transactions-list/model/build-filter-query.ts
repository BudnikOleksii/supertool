import type {
  CATEGORY_SEARCH_PARAM,
  SEARCH_SEARCH_PARAM,
  SORT_BY_SEARCH_PARAM,
  SORT_ORDER_SEARCH_PARAM,
  TYPE_SEARCH_PARAM,
} from '@supertool/entities/src/transaction/model/search-params';
import { PAGE_SEARCH_PARAM } from '@supertool/entities/src/transaction/model/search-params';

type FilterParam =
  | typeof CATEGORY_SEARCH_PARAM
  | typeof SEARCH_SEARCH_PARAM
  | typeof SORT_BY_SEARCH_PARAM
  | typeof SORT_ORDER_SEARCH_PARAM
  | typeof TYPE_SEARCH_PARAM;

export type FilterChange = Partial<Record<FilterParam, string>>;

export const buildFilterQuery = (currentQuery: string, change: FilterChange): string => {
  const next = new URLSearchParams(currentQuery);

  for (const [name, value] of Object.entries(change)) {
    if (value === '') {
      next.delete(name);
    } else {
      next.set(name, value);
    }
  }

  next.delete(PAGE_SEARCH_PARAM);

  return next.toString();
};
