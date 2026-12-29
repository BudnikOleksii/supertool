import 'server-only';
import { DEFAULT_PAGE_SIZE, FIRST_PAGE } from '@supertool/config/src/api-limits/pagination';
import type { RecurringTransactionStatus } from '@supertool/core/src/api-contract/types.gen';
import type { RecurringTransactionsApi } from '@supertool/core/src/ports/backend-api';

import { fetchRecurringTransactions } from './fetch-recurring-transactions';

const COUNT_PROBE_LIMIT = 1;

interface FindNearestRecurringTransactionPageParams {
  recurringTransactionsApi: RecurringTransactionsApi;
  status?: RecurringTransactionStatus | undefined;
  page: number;
  locale: string;
}

export const findNearestRecurringTransactionPage = async ({
  recurringTransactionsApi,
  status,
  page,
  locale,
}: FindNearestRecurringTransactionPageParams): Promise<number> => {
  const result = await fetchRecurringTransactions(
    recurringTransactionsApi,
    { page: FIRST_PAGE, limit: COUNT_PROBE_LIMIT, status },
    locale,
  );

  if (result.status === 'error') {
    return page;
  }

  const lastPage = Math.ceil(result.recurringTransactions.meta.total / DEFAULT_PAGE_SIZE);

  return Math.max(FIRST_PAGE, Math.min(page, lastPage));
};
