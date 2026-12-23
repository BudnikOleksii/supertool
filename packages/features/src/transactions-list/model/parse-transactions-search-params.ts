import { FIRST_PAGE, MAX_PAGE } from '@supertool/config/src/api-limits/pagination';
import { normalizeSearchParam } from '@supertool/core/src/primitives/search-params/normalize-search-param';
import type { TransactionViewParams } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';
import { parseTransactionViewParams } from '@supertool/entities/src/transaction/model/parse-transaction-view-params';
import { PAGE_SEARCH_PARAM } from '@supertool/entities/src/transaction/model/search-params';

type RawSearchParams = Record<string, string | string[] | undefined>;

export interface TransactionsSearchParams extends TransactionViewParams {
  period: string;
  page: number;
}

const parsePage = (value: string | undefined): number => {
  const parsedPage = Number(value);

  if (!Number.isInteger(parsedPage) || parsedPage < FIRST_PAGE) {
    return FIRST_PAGE;
  }

  return Math.min(parsedPage, MAX_PAGE);
};

export const parseTransactionsSearchParams = (
  searchParams: RawSearchParams,
  period: string,
): TransactionsSearchParams => ({
  period,
  page: parsePage(normalizeSearchParam(searchParams[PAGE_SEARCH_PARAM])),
  ...parseTransactionViewParams(searchParams),
});
