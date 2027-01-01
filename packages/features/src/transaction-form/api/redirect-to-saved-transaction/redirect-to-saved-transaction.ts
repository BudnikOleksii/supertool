import 'server-only';
import { revalidatePath } from 'next/cache';

import {
  DEFAULT_PAGE_SIZE,
  FIRST_PAGE,
  MAX_PAGE_SIZE,
} from '@supertool/config/src/api-limits/pagination';
import { ROUTES } from '@supertool/config/src/routes/routes';
import type { TransactionType } from '@supertool/core/src/api-contract/types.gen';
import type { TransactionsApi } from '@supertool/core/src/ports/backend-api';
import { addCalendarDays } from '@supertool/core/src/primitives/date/add-calendar-days';
import type { ListPeriodFromAddress } from '@supertool/entities/src/period/model/list-period';
import {
  buildPeriodQuery,
  getListDateRange,
} from '@supertool/entities/src/period/model/list-period';
import type { MonthDateRange } from '@supertool/entities/src/period/model/period';
import { getPeriodFromDate } from '@supertool/entities/src/period/model/period';
import { fetchTransactions } from '@supertool/entities/src/transaction/api/fetch-transactions';
import type { TransactionViewParams } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';
import { buildTransactionsRedirectQuery } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';

const NEXT_PAGE_STEP = 1;
const ONE_DAY = 1;
const COUNT_LIMIT = 1;
const NOT_FOUND_INDEX = -1;

type DateRange = Partial<MonthDateRange>;

interface TransactionInView {
  transactionsApi: TransactionsApi;
  id: string;
  view: TransactionViewParams;
  locale: string;
}

interface TransactionInRange extends TransactionInView {
  range: DateRange;
}

interface TransactionOfDate extends TransactionInView {
  date: string;
}

const fetchPositionInRange = async (
  params: TransactionInRange,
  page = FIRST_PAGE,
): Promise<number | null> => {
  const { transactionsApi, id, range, view, locale } = params;
  const result = await fetchTransactions(
    transactionsApi,
    { ...range, ...view, page, limit: MAX_PAGE_SIZE },
    locale,
  );

  if (result.status === 'error') {
    return null;
  }

  const { data, meta } = result.transactions;
  const index = data.findIndex((transaction) => transaction.id === id);

  if (index !== NOT_FOUND_INDEX) {
    return (page - FIRST_PAGE) * MAX_PAGE_SIZE + index;
  }

  return page * MAX_PAGE_SIZE < meta.total
    ? fetchPositionInRange(params, page + NEXT_PAGE_STEP)
    : null;
};

const getRangeBeforeDay = (date: string, { sortOrder }: TransactionViewParams): DateRange =>
  sortOrder === 'asc'
    ? { dateTo: addCalendarDays(date, -ONE_DAY) }
    : { dateFrom: addCalendarDays(date, ONE_DAY) };

const fetchPositionInAllMonths = async ({
  date,
  ...target
}: TransactionOfDate): Promise<number | null> => {
  const { transactionsApi, view, locale } = target;
  const indexInDay = await fetchPositionInRange({
    ...target,
    range: { dateFrom: date, dateTo: date },
  });

  if (indexInDay === null) {
    return null;
  }

  if (view.sortBy !== 'date') {
    return fetchPositionInRange({ ...target, range: {} });
  }

  const result = await fetchTransactions(
    transactionsApi,
    { ...getRangeBeforeDay(date, view), ...view, page: FIRST_PAGE, limit: COUNT_LIMIT },
    locale,
  );

  return result.status === 'error' ? null : result.transactions.meta.total + indexInDay;
};

const getPageOfPosition = (position: number | null): number =>
  position === null ? FIRST_PAGE : Math.floor(position / DEFAULT_PAGE_SIZE) + FIRST_PAGE;

interface SavedTransactionParams extends TransactionOfDate {
  type: TransactionType;
  listPeriod: ListPeriodFromAddress;
}

export const redirectToSavedTransaction = async ({
  type,
  listPeriod,
  ...target
}: SavedTransactionParams): Promise<never> => {
  const { date, view, locale } = target;
  const periodOfDate = { period: getPeriodFromDate(date), isAllMonths: false };
  const isHiddenByType = view.type !== undefined && view.type !== type;

  const fetchPosition = async (): Promise<number | null> =>
    listPeriod.isAllMonths
      ? fetchPositionInAllMonths(target)
      : fetchPositionInRange({ ...target, range: getListDateRange(periodOfDate) });

  const page = isHiddenByType ? FIRST_PAGE : getPageOfPosition(await fetchPosition());

  revalidatePath(ROUTES.transactions);

  return redirect({
    href: {
      pathname: ROUTES.transactions,
      query: {
        ...buildPeriodQuery(listPeriod.isAllMonths ? listPeriod : periodOfDate),
        ...buildTransactionsRedirectQuery(page, view),
      },
    },
    locale,
  });
};
