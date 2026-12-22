import { revalidatePath } from 'next/cache';

import { DEFAULT_PAGE_SIZE, FIRST_PAGE } from '@supertool/config/src/api-limits/pagination';
import { ROUTES } from '@supertool/config/src/routes/routes';
import type { TransactionsApi } from '@supertool/core/src/ports/backend-api';
import { getNextCalendarDate } from '@supertool/core/src/primitives/date/get-next-calendar-date';
import { getMonthDateRange, parsePeriod } from '@supertool/entities/src/period/model/period';
import { PERIOD_SEARCH_PARAM } from '@supertool/entities/src/period/model/search-params';
import { fetchTransactions } from '@supertool/entities/src/transaction/api/fetch-transactions';
import { buildTransactionsRedirectQuery } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';

const PERIOD_START_INDEX = 0;
const PERIOD_LENGTH = 7;
const COUNT_PROBE_LIMIT = 1;

interface TransactionMonthParams {
  transactionsApi: TransactionsApi;
  date: string;
  locale: string;
}

const getTransactionPage = async ({
  transactionsApi,
  date,
  period,
  locale,
}: TransactionMonthParams & { period: string }): Promise<number> => {
  const { dateTo } = getMonthDateRange(parsePeriod(period));
  const result = await fetchTransactions(
    transactionsApi,
    {
      dateFrom: getNextCalendarDate(date),
      dateTo,
      page: FIRST_PAGE,
      limit: COUNT_PROBE_LIMIT,
    },
    locale,
  );

  if (result.status === 'error') {
    return FIRST_PAGE;
  }

  const transactionsBefore = result.transactions.meta.total;

  return Math.floor(transactionsBefore / DEFAULT_PAGE_SIZE) + FIRST_PAGE;
};

export const redirectToTransactionMonth = async ({
  transactionsApi,
  date,
  locale,
}: TransactionMonthParams): Promise<never> => {
  const period = date.slice(PERIOD_START_INDEX, PERIOD_LENGTH);
  const page = await getTransactionPage({ transactionsApi, date, period, locale });

  revalidatePath(ROUTES.transactions);

  return redirect({
    href: {
      pathname: ROUTES.transactions,
      query: { [PERIOD_SEARCH_PARAM]: period, ...buildTransactionsRedirectQuery(page) },
    },
    locale,
  });
};
