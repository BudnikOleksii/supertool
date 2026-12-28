import 'server-only';
import { revalidatePath } from 'next/cache';

import { FIRST_PAGE } from '@supertool/config/src/api-limits/pagination';
import { ROUTES } from '@supertool/config/src/routes/routes';
import type {
  RecurringTransactionResponseDto,
  RecurringTransactionStatus,
} from '@supertool/core/src/api-contract/types.gen';
import type { RecurringTransactionsApi } from '@supertool/core/src/ports/backend-api';
import { findRecurringTransactionPage } from '@supertool/entities/src/recurring-transaction/api/find-recurring-transaction-page';
import { STATUS_SEARCH_PARAM } from '@supertool/entities/src/recurring-transaction/model/search-params';
import { PAGE_SEARCH_PARAM } from '@supertool/entities/src/transaction/model/search-params';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';

interface SavedRecurringTransactionParams {
  recurringTransactionsApi: RecurringTransactionsApi;
  savedRule: RecurringTransactionResponseDto;
  status?: RecurringTransactionStatus | undefined;
  locale: string;
}

export const redirectToSavedRecurringTransaction = async (
  params: SavedRecurringTransactionParams,
): Promise<never> => {
  const { recurringTransactionsApi, savedRule, status, locale } = params;
  const isHiddenByStatus = status !== undefined && status !== savedRule.status;
  const foundPage = isHiddenByStatus
    ? null
    : await findRecurringTransactionPage({
        recurringTransactionsApi,
        id: savedRule.id,
        status,
        locale,
      });
  const page = foundPage ?? FIRST_PAGE;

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
