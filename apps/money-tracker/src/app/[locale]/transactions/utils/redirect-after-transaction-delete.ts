import { revalidatePath } from 'next/cache';

import { DEFAULT_PAGE_SIZE, FIRST_PAGE } from '@supertool/config/src/api-limits/pagination';
import { ROUTES } from '@supertool/config/src/routes/routes';
import type { TransactionsApi } from '@supertool/core/src/ports/backend-api';
import { getMonthDateRange, parsePeriod } from '@supertool/entities/src/period/model/period';
import { PERIOD_SEARCH_PARAM } from '@supertool/entities/src/period/model/search-params';
import { fetchTransactions } from '@supertool/entities/src/transaction/api/fetch-transactions';
import type { TransactionViewParams } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';
import { buildTransactionsRedirectQuery } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';

const COUNT_PROBE_LIMIT = 1;
const EMPTY_COUNT = 0;

const getLastPageForPeriod = async (
  transactionsApi: TransactionsApi,
  period: string,
  locale: string,
): Promise<number> => {
  const { dateFrom, dateTo } = getMonthDateRange(parsePeriod(period));
  const result = await fetchTransactions(
    transactionsApi,
    {
      dateFrom,
      dateTo,
      page: FIRST_PAGE,
      limit: COUNT_PROBE_LIMIT,
    },
    locale,
  );

  if (result.status === 'error') {
    return FIRST_PAGE;
  }

  const { total } = result.transactions.meta;

  if (total === EMPTY_COUNT) {
    return FIRST_PAGE;
  }

  return Math.ceil(total / DEFAULT_PAGE_SIZE);
};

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
  const lastPage = await getLastPageForPeriod(transactionsApi, period, locale);
  const targetPage = Math.min(page, lastPage);

  revalidatePath(ROUTES.transactions);

  return redirect({
    href: {
      pathname: ROUTES.transactions,
      query: { [PERIOD_SEARCH_PARAM]: period, ...buildTransactionsRedirectQuery(targetPage, view) },
    },
    locale,
  });
};
