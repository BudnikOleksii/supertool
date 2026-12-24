import { FIRST_PAGE } from '@supertool/config/src/api-limits/pagination';
import { PERIOD_SEARCH_PARAM } from '@supertool/entities/src/period/model/search-params';

import type { TransactionsSearchParams } from './parse-transactions-search-params';

import { buildListQuery } from './build-list-query';
import { checkHasActiveFilters } from './check-has-active-filters';

export interface EmptyState {
  copyKey: 'empty' | 'noMatches' | 'noSearchMatches';
  clearQuery?: Record<string, string>;
}

export const getEmptyState = (params: TransactionsSearchParams): EmptyState => {
  if (params.search !== undefined) {
    return {
      copyKey: 'noSearchMatches',
      clearQuery: buildListQuery({ ...params, search: undefined, page: FIRST_PAGE }),
    };
  }

  return checkHasActiveFilters(params)
    ? { copyKey: 'noMatches', clearQuery: { [PERIOD_SEARCH_PARAM]: params.period } }
    : { copyKey: 'empty' };
};
