import { normalizeSearchParam } from '@supertool/core/src/primitives/search-params/normalize-search-param';
import { checkIsSelectablePeriod } from '@supertool/entities/src/period/model/period';
import { PERIOD_SEARCH_PARAM } from '@supertool/entities/src/period/model/search-params';
import { buildTransactionsRedirectQuery } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';
import { parsePageParam } from '@supertool/entities/src/transaction/model/parse-page-param';
import { parseTransactionViewParams } from '@supertool/entities/src/transaction/model/parse-transaction-view-params';
import { PAGE_SEARCH_PARAM } from '@supertool/entities/src/transaction/model/search-params';

export const parseListQuery = (
  searchParams: Record<string, string | string[] | undefined>,
): Record<string, string> => {
  const period = normalizeSearchParam(searchParams[PERIOD_SEARCH_PARAM]);
  const page = parsePageParam(normalizeSearchParam(searchParams[PAGE_SEARCH_PARAM]));

  return {
    ...(period !== undefined && checkIsSelectablePeriod(period)
      ? { [PERIOD_SEARCH_PARAM]: period }
      : {}),
    ...buildTransactionsRedirectQuery(page, parseTransactionViewParams(searchParams)),
  };
};
