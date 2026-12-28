import 'server-only';
import { revalidatePath } from 'next/cache';

import { DEFAULT_PAGE_SIZE, FIRST_PAGE } from '@supertool/config/src/api-limits/pagination';
import { ROUTES } from '@supertool/config/src/routes/routes';
import type {
  RecurringTransactionResponseDto,
  RecurringTransactionStatus,
} from '@supertool/core/src/api-contract/types.gen';
import type { RecurringTransactionsApi } from '@supertool/core/src/ports/backend-api';
import { fetchRecurringTransactions } from '@supertool/entities/src/recurring-transaction/api/fetch-recurring-transactions';
import { STATUS_SEARCH_PARAM } from '@supertool/entities/src/recurring-transaction/model/search-params';
import { PAGE_SEARCH_PARAM } from '@supertool/entities/src/transaction/model/search-params';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';

const NEXT_PAGE_STEP = 1;

interface SavedRecurringTransactionParams {
  recurringTransactionsApi: RecurringTransactionsApi;
  savedRule: RecurringTransactionResponseDto;
  status?: RecurringTransactionStatus | undefined;
  locale: string;
}

const fetchPageOfRule = async (
  params: SavedRecurringTransactionParams,
  page = FIRST_PAGE,
): Promise<number> => {
  const { recurringTransactionsApi, savedRule, status, locale } = params;
  const result = await fetchRecurringTransactions(
    recurringTransactionsApi,
    { page, limit: DEFAULT_PAGE_SIZE, status },
    locale,
  );

  if (result.status === 'error') {
    return FIRST_PAGE;
  }

  const { data, meta } = result.recurringTransactions;

  if (data.some(({ id }) => id === savedRule.id)) {
    return page;
  }

  return page * DEFAULT_PAGE_SIZE < meta.total
    ? fetchPageOfRule(params, page + NEXT_PAGE_STEP)
    : FIRST_PAGE;
};

export const redirectToSavedRecurringTransaction = async (
  params: SavedRecurringTransactionParams,
): Promise<never> => {
  const { savedRule, status, locale } = params;
  const isHiddenByStatus = status !== undefined && status !== savedRule.status;
  const page = isHiddenByStatus ? FIRST_PAGE : await fetchPageOfRule(params);

  revalidatePath(ROUTES.transactionsRecurring);
  revalidatePath(ROUTES.transactions);

  return redirect({
    href: {
      pathname: ROUTES.transactionsRecurring,
      query: {
        ...(status === undefined ? {} : { [STATUS_SEARCH_PARAM]: status }),
        ...(page > FIRST_PAGE ? { [PAGE_SEARCH_PARAM]: String(page) } : {}),
      },
    },
    locale,
  });
};
