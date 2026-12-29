import 'server-only';
import { revalidatePath } from 'next/cache';

import { ROUTES } from '@supertool/config/src/routes/routes';
import type { TransactionsApi } from '@supertool/core/src/ports/backend-api';
import { getMonthDateRange, parsePeriod } from '@supertool/entities/src/period/model/period';
import { PERIOD_SEARCH_PARAM } from '@supertool/entities/src/period/model/search-params';
import { findNearestTransactionPage } from '@supertool/entities/src/transaction/api/find-nearest-transaction-page';
import type { TransactionViewParams } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';
import { buildTransactionsRedirectQuery } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';

interface RedirectAfterDeleteParams {
  transactionsApi: TransactionsApi;
  period: string;
  page: number;
  locale: string;
  view: TransactionViewParams;
}

export const redirectAfterTransactionDelete = async ({
  transactionsApi,
  period,
  page,
  locale,
  view,
}: RedirectAfterDeleteParams): Promise<never> => {
  const targetPage = await findNearestTransactionPage({
    transactionsApi,
    ...getMonthDateRange(parsePeriod(period)),
    type: view.type,
    categoryId: view.categoryId,
    search: view.search,
    page,
    locale,
  });

  revalidatePath(ROUTES.transactions);

  return redirect({
    href: {
      pathname: ROUTES.transactions,
      query: { [PERIOD_SEARCH_PARAM]: period, ...buildTransactionsRedirectQuery(targetPage, view) },
    },
    locale,
  });
};
