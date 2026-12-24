import 'server-only';
import { revalidatePath } from 'next/cache';

import { DEFAULT_PAGE_SIZE, FIRST_PAGE } from '@supertool/config/src/api-limits/pagination';
import { ROUTES } from '@supertool/config/src/routes/routes';
import type { TransactionType } from '@supertool/core/src/api-contract/types.gen';
import type { TransactionsApi } from '@supertool/core/src/ports/backend-api';
import {
  getMonthDateRange,
  getPeriodFromDate,
  parsePeriod,
} from '@supertool/entities/src/period/model/period';
import { PERIOD_SEARCH_PARAM } from '@supertool/entities/src/period/model/search-params';
import { fetchTransactions } from '@supertool/entities/src/transaction/api/fetch-transactions';
import type { TransactionViewParams } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';
import { buildTransactionsRedirectQuery } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';

const NEXT_PAGE_STEP = 1;

interface TransactionInView {
  transactionsApi: TransactionsApi;
  id: string;
  period: string;
  view: TransactionViewParams;
  locale: string;
}

const fetchPageOfTransaction = async (
  params: TransactionInView,
  page = FIRST_PAGE,
): Promise<number> => {
  const { transactionsApi, id, period, view, locale } = params;
  const result = await fetchTransactions(
    transactionsApi,
    { ...getMonthDateRange(parsePeriod(period)), ...view, page, limit: DEFAULT_PAGE_SIZE },
    locale,
  );

  if (result.status === 'error') {
    return FIRST_PAGE;
  }

  const { data, meta } = result.transactions;

  if (data.some((transaction) => transaction.id === id)) {
    return page;
  }

  return page * DEFAULT_PAGE_SIZE < meta.total
    ? fetchPageOfTransaction(params, page + NEXT_PAGE_STEP)
    : FIRST_PAGE;
};

interface SavedTransactionParams extends Omit<TransactionInView, 'period'> {
  date: string;
  type: TransactionType;
}

export const redirectToSavedTransaction = async ({
  date,
  type,
  view,
  locale,
  ...target
}: SavedTransactionParams): Promise<never> => {
  const period = getPeriodFromDate(date);
  const isHiddenByType = view.type !== undefined && view.type !== type;
  const page = isHiddenByType
    ? FIRST_PAGE
    : await fetchPageOfTransaction({ ...target, period, view, locale });

  revalidatePath(ROUTES.transactions);

  return redirect({
    href: {
      pathname: ROUTES.transactions,
      query: { [PERIOD_SEARCH_PARAM]: period, ...buildTransactionsRedirectQuery(page, view) },
    },
    locale,
  });
};
