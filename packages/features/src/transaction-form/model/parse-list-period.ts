import { normalizeSearchParam } from '@supertool/core/src/primitives/search-params/normalize-search-param';
import type { ListPeriodFromAddress } from '@supertool/entities/src/period/model/list-period';
import { checkIsAllMonths } from '@supertool/entities/src/period/model/list-period';
import { checkIsSelectablePeriod } from '@supertool/entities/src/period/model/period';
import {
  ALL_MONTHS_SEARCH_PARAM,
  PERIOD_SEARCH_PARAM,
} from '@supertool/entities/src/period/model/search-params';

export const parseListPeriod = (
  searchParams: Record<string, string | string[] | undefined>,
): ListPeriodFromAddress => {
  const period = normalizeSearchParam(searchParams[PERIOD_SEARCH_PARAM]);

  return {
    isAllMonths: checkIsAllMonths(normalizeSearchParam(searchParams[ALL_MONTHS_SEARCH_PARAM])),
    ...(period !== undefined && checkIsSelectablePeriod(period) ? { period } : {}),
  };
};
