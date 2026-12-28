import 'server-only';
import { revalidatePath } from 'next/cache';

import { DEFAULT_PAGE_SIZE, FIRST_PAGE } from '@supertool/config/src/api-limits/pagination';
import { ROUTES } from '@supertool/config/src/routes/routes';
import type { RecurringTransactionResponseDto } from '@supertool/core/src/api-contract/types.gen';
import type { RecurringTransactionsApi } from '@supertool/core/src/ports/backend-api';
import { fetchRecurringTransactions } from '@supertool/entities/src/recurring-transaction/api/fetch-recurring-transactions';
import { findRecurringTransactionPage } from '@supertool/entities/src/recurring-transaction/api/find-recurring-transaction-page';
import { STATUS_SEARCH_PARAM } from '@supertool/entities/src/recurring-transaction/model/search-params';
import { PAGE_SEARCH_PARAM } from '@supertool/entities/src/transaction/model/search-params';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';

import type { RecurringTransactionListPlace } from '../../model/manage-recurring-transaction-input';

const COUNT_PROBE_LIMIT = 1;

interface ListPlaceParams {
  recurringTransactionsApi: RecurringTransactionsApi;
  place: RecurringTransactionListPlace;
}

interface ShowListAfterChangeParams extends ListPlaceParams {
  changedRule: RecurringTransactionResponseDto | null;
}

const fetchNearestPage = async ({
  recurringTransactionsApi,
  place: { status, page, locale },
}: ListPlaceParams): Promise<number> => {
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

const fetchTargetPage = async ({
  recurringTransactionsApi,
  place,
  changedRule,
}: ShowListAfterChangeParams): Promise<number> => {
  const { status, page, locale } = place;
  const isInList = changedRule !== null && (status === undefined || status === changedRule.status);

  if (!isInList) {
    return fetchNearestPage({ recurringTransactionsApi, place });
  }

  const foundPage = await findRecurringTransactionPage({
    recurringTransactionsApi,
    id: changedRule.id,
    status,
    locale,
  });

  return foundPage ?? page;
};

export const showListAfterChange = async (
  params: ShowListAfterChangeParams,
): Promise<ActionState> => {
  const { status, page, locale } = params.place;

  revalidatePath(ROUTES.transactionsRecurring);
  revalidatePath(ROUTES.transactions);

  const targetPage = await fetchTargetPage(params);

  if (targetPage === page) {
    return { status: 'success' };
  }

  return redirect({
    href: {
      pathname: ROUTES.transactionsRecurring,
      query: {
        ...(status === undefined ? {} : { [STATUS_SEARCH_PARAM]: status }),
        ...(targetPage > FIRST_PAGE ? { [PAGE_SEARCH_PARAM]: String(targetPage) } : {}),
      },
    },
    locale,
  });
};
