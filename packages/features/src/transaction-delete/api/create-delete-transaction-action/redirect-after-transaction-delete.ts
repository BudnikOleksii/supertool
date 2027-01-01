import 'server-only';
import { revalidatePath } from 'next/cache';

import { ROUTES } from '@supertool/config/src/routes/routes';
import type { TransactionsApi } from '@supertool/core/src/ports/backend-api';
import type { ListPeriod } from '@supertool/entities/src/period/model/list-period';
import {
  buildPeriodQuery,
  getListDateRange,
} from '@supertool/entities/src/period/model/list-period';
import { findNearestTransactionPage } from '@supertool/entities/src/transaction/api/find-nearest-transaction-page';
import type { TransactionViewParams } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';
import { buildTransactionsRedirectQuery } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';

interface RedirectAfterDeleteParams extends ListPeriod {
  transactionsApi: TransactionsApi;
  page: number;
  locale: string;
  view: TransactionViewParams;
}

export const redirectAfterTransactionDelete = async ({
  transactionsApi,
  period,
  isAllMonths,
  page,
  locale,
  view,
}: RedirectAfterDeleteParams): Promise<never> => {
  const targetPage = await findNearestTransactionPage({
    transactionsApi,
    ...getListDateRange({ period, isAllMonths }),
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
      query: {
        ...buildPeriodQuery({ period, isAllMonths }),
        ...buildTransactionsRedirectQuery(targetPage, view),
      },
    },
    locale,
  });
};
