import { FIRST_PAGE } from '@supertool/config/src/api-limits/pagination';
import { buildPeriodQuery } from '@supertool/entities/src/period/model/list-period';

import type { TransactionsSearchParams } from './parse-transactions-search-params';

import { buildListQuery } from './build-list-query';
import { checkHasActiveFilters } from './check-has-active-filters';

type EmptyCopyKey = 'empty' | 'noMatches' | 'noSearchMatches';

export interface EmptyState {
  titleKey: `${EmptyCopyKey}.title` | 'empty.allMonthsTitle';
  descriptionKey:
    | `${EmptyCopyKey}.description`
    | 'empty.allMonthsDescription'
    | 'noSearchMatches.allMonthsDescription';
  clear?: {
    labelKey: 'noMatches.clear' | 'noSearchMatches.clear';
    query: Record<string, string>;
  };
  allMonthsQuery?: Record<string, string> | undefined;
}

const getAllMonthsQuery = (params: TransactionsSearchParams): EmptyState['allMonthsQuery'] =>
  params.isAllMonths
    ? undefined
    : buildListQuery({ ...params, isAllMonths: true, page: FIRST_PAGE });

export const getEmptyState = (params: TransactionsSearchParams): EmptyState => {
  const { isAllMonths } = params;

  if (params.search !== undefined) {
    return {
      titleKey: 'noSearchMatches.title',
      descriptionKey: isAllMonths
        ? 'noSearchMatches.allMonthsDescription'
        : 'noSearchMatches.description',
      clear: {
        labelKey: 'noSearchMatches.clear',
        query: buildListQuery({ ...params, search: undefined, page: FIRST_PAGE }),
      },
      allMonthsQuery: getAllMonthsQuery(params),
    };
  }

  if (checkHasActiveFilters(params)) {
    return {
      titleKey: 'noMatches.title',
      descriptionKey: 'noMatches.description',
      clear: { labelKey: 'noMatches.clear', query: buildPeriodQuery(params) },
      allMonthsQuery: getAllMonthsQuery(params),
    };
  }

  return isAllMonths
    ? { titleKey: 'empty.allMonthsTitle', descriptionKey: 'empty.allMonthsDescription' }
    : { titleKey: 'empty.title', descriptionKey: 'empty.description' };
};
