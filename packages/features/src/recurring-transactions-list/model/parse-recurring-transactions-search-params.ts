import type { RecurringTransactionStatus } from '@supertool/config/src/api-limits/recurring-transaction';
import { RECURRING_TRANSACTION_STATUS_LIST } from '@supertool/config/src/api-limits/recurring-transaction';
import { normalizeSearchParam } from '@supertool/core/src/primitives/search-params/normalize-search-param';
import { STATUS_SEARCH_PARAM } from '@supertool/entities/src/recurring-transaction/model/search-params';
import { parsePageParam } from '@supertool/entities/src/transaction/model/parse-page-param';
import { PAGE_SEARCH_PARAM } from '@supertool/entities/src/transaction/model/search-params';

type RawSearchParams = Record<string, string | string[] | undefined>;

export interface RecurringTransactionsSearchParams {
  status: RecurringTransactionStatus | undefined;
  page: number;
}

const parseStatus = (value: string | undefined): RecurringTransactionStatus | undefined =>
  RECURRING_TRANSACTION_STATUS_LIST.find((status) => status === value);

export const parseRecurringTransactionsSearchParams = (
  searchParams: RawSearchParams,
): RecurringTransactionsSearchParams => ({
  status: parseStatus(normalizeSearchParam(searchParams[STATUS_SEARCH_PARAM])),
  page: parsePageParam(normalizeSearchParam(searchParams[PAGE_SEARCH_PARAM])),
});
