import 'server-only';
import { DEFAULT_PAGE_SIZE, FIRST_PAGE } from '@supertool/config/src/api-limits/pagination';
import type { TransactionType } from '@supertool/core/src/api-contract/types.gen';
import type { TransactionsApi } from '@supertool/core/src/ports/backend-api';

import { fetchTransactions } from './fetch-transactions';

const COUNT_PROBE_LIMIT = 1;

export interface FindNearestTransactionPageParams {
  transactionsApi: TransactionsApi;
  dateFrom?: string | undefined;
  dateTo?: string | undefined;
  type?: TransactionType | undefined;
  categoryId?: string | undefined;
  search?: string | undefined;
  page: number;
  locale: string;
}

export const findNearestTransactionPage = async ({
  transactionsApi,
  page,
  locale,
  ...filters
}: FindNearestTransactionPageParams): Promise<number> => {
  const result = await fetchTransactions(
    transactionsApi,
    { ...filters, page: FIRST_PAGE, limit: COUNT_PROBE_LIMIT },
    locale,
  );

  if (result.status === 'error') {
    return FIRST_PAGE;
  }

  const lastPage = Math.ceil(result.transactions.meta.total / DEFAULT_PAGE_SIZE);

  return Math.max(FIRST_PAGE, Math.min(page, lastPage));
};
