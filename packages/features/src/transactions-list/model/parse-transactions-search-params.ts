import { normalizeSearchParam } from '@supertool/core/src/primitives/search-params/normalize-search-param';
import type { TransactionViewParams } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';
import { parsePageParam } from '@supertool/entities/src/transaction/model/parse-page-param';
import { parseTransactionViewParams } from '@supertool/entities/src/transaction/model/parse-transaction-view-params';
import { PAGE_SEARCH_PARAM } from '@supertool/entities/src/transaction/model/search-params';

type RawSearchParams = Record<string, string | string[] | undefined>;

export interface TransactionsSearchParams extends TransactionViewParams {
  period: string;
  page: number;
}

export const parseTransactionsSearchParams = (
  searchParams: RawSearchParams,
  period: string,
): TransactionsSearchParams => ({
  period,
  page: parsePageParam(normalizeSearchParam(searchParams[PAGE_SEARCH_PARAM])),
  ...parseTransactionViewParams(searchParams),
});
