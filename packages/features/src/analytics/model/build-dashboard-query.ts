import type {
  DATE_FROM_SEARCH_PARAM,
  DATE_TO_SEARCH_PARAM,
} from '@supertool/entities/src/period/model/search-params';
import type { TYPE_SEARCH_PARAM } from '@supertool/entities/src/transaction/model/search-params';
import { PAGE_SEARCH_PARAM } from '@supertool/entities/src/transaction/model/search-params';

type DashboardSearchParam =
  | typeof DATE_FROM_SEARCH_PARAM
  | typeof DATE_TO_SEARCH_PARAM
  | typeof TYPE_SEARCH_PARAM;

export type DashboardQueryChange = Partial<Record<DashboardSearchParam, string | undefined>>;

export const buildDashboardQuery = (
  currentQuery: string,
  change: DashboardQueryChange,
): Record<string, string> => {
  const next = new URLSearchParams(currentQuery);

  Object.entries(change).forEach(([name, value]) => {
    if (value === undefined) {
      next.delete(name);
    } else {
      next.set(name, value);
    }
  });
  next.delete(PAGE_SEARCH_PARAM);

  return Object.fromEntries(next);
};
