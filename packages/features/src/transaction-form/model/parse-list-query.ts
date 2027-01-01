import { normalizeSearchParam } from '@supertool/core/src/primitives/search-params/normalize-search-param';
import { buildPeriodQuery } from '@supertool/entities/src/period/model/list-period';
import { buildTransactionsRedirectQuery } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';
import { parsePageParam } from '@supertool/entities/src/transaction/model/parse-page-param';
import { parseTransactionViewParams } from '@supertool/entities/src/transaction/model/parse-transaction-view-params';
import { PAGE_SEARCH_PARAM } from '@supertool/entities/src/transaction/model/search-params';

import { parseListPeriod } from './parse-list-period';

export const parseListQuery = (
  searchParams: Record<string, string | string[] | undefined>,
): Record<string, string> => {
  const page = parsePageParam(normalizeSearchParam(searchParams[PAGE_SEARCH_PARAM]));

  return {
    ...buildPeriodQuery(parseListPeriod(searchParams)),
    ...buildTransactionsRedirectQuery(page, parseTransactionViewParams(searchParams)),
  };
};
