import 'server-only';
import { DEFAULT_PAGE_SIZE, FIRST_PAGE } from '@supertool/config/src/api-limits/pagination';
import type { RecurringTransactionStatus } from '@supertool/core/src/api-contract/types.gen';
import type { RecurringTransactionsApi } from '@supertool/core/src/ports/backend-api';

import { fetchRecurringTransactions } from './fetch-recurring-transactions';

const NEXT_PAGE_STEP = 1;

interface FindRecurringTransactionPageParams {
  recurringTransactionsApi: RecurringTransactionsApi;
  id: string;
  status?: RecurringTransactionStatus | undefined;
  locale: string;
}

const searchFromPage = async (
  params: FindRecurringTransactionPageParams,
  page: number,
): Promise<number | null> => {
  const { recurringTransactionsApi, id, status, locale } = params;
  const result = await fetchRecurringTransactions(
    recurringTransactionsApi,
    { page, limit: DEFAULT_PAGE_SIZE, status },
    locale,
  );

  if (result.status === 'error') {
    return null;
  }

  const { data, meta } = result.recurringTransactions;

  if (data.some((rule) => rule.id === id)) {
    return page;
  }

  return page * DEFAULT_PAGE_SIZE < meta.total
    ? searchFromPage(params, page + NEXT_PAGE_STEP)
    : null;
};

export const findRecurringTransactionPage = async (
  params: FindRecurringTransactionPageParams,
): Promise<number | null> => searchFromPage(params, FIRST_PAGE);
