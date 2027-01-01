import { normalizeSearchParam } from '@supertool/core/src/primitives/search-params/normalize-search-param';
import type { ListPeriod } from '@supertool/entities/src/period/model/list-period';
import { checkIsAllMonths } from '@supertool/entities/src/period/model/list-period';
import { ALL_MONTHS_SEARCH_PARAM } from '@supertool/entities/src/period/model/search-params';
import type { TransactionViewParams } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';
import { parsePageParam } from '@supertool/entities/src/transaction/model/parse-page-param';
import { parseTransactionViewParams } from '@supertool/entities/src/transaction/model/parse-transaction-view-params';
import { PAGE_SEARCH_PARAM } from '@supertool/entities/src/transaction/model/search-params';

type RawSearchParams = Record<string, string | string[] | undefined>;

export interface TransactionsSearchParams extends ListPeriod, TransactionViewParams {
  page: number;
}

export const parseTransactionsSearchParams = (
  searchParams: RawSearchParams,
  period: string,
): TransactionsSearchParams => ({
  period,
  isAllMonths: checkIsAllMonths(normalizeSearchParam(searchParams[ALL_MONTHS_SEARCH_PARAM])),
  page: parsePageParam(normalizeSearchParam(searchParams[PAGE_SEARCH_PARAM])),
  ...parseTransactionViewParams(searchParams),
});
