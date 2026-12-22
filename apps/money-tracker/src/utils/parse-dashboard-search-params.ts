import type { TransactionType } from '@supertool/core/src/api-contract/types.gen';
import type { TransactionsApi } from '@supertool/core/src/ports/backend-api';
import { checkIsCalendarDate } from '@supertool/core/src/primitives/date/calendar-date';
import { normalizeSearchParam } from '@supertool/core/src/primitives/search-params/normalize-search-param';
import { resolveDefaultPeriod } from '@supertool/entities/src/period/api/resolve-default-period';
import type { MonthDateRange } from '@supertool/entities/src/period/model/period';
import {
  checkIsSelectablePeriod,
  getMonthDateRange,
  getPeriodFromDate,
  parsePeriod,
} from '@supertool/entities/src/period/model/period';
import {
  DATE_FROM_SEARCH_PARAM,
  DATE_TO_SEARCH_PARAM,
} from '@supertool/entities/src/period/model/search-params';
import { TYPE_SEARCH_PARAM } from '@supertool/entities/src/transaction/model/search-params';
import { TRANSACTION_TYPE_LIST } from '@supertool/entities/src/transaction/model/transaction-type';

type RawSearchParams = Record<string, string | string[] | undefined>;

export interface DashboardSearchParams {
  dateFrom: string;
  dateTo: string;
  type?: TransactionType | undefined;
}

const parseRange = (
  dateFrom: string | undefined,
  dateTo: string | undefined,
): MonthDateRange | undefined => {
  if (dateFrom === undefined || dateTo === undefined) {
    return undefined;
  }

  if (!checkIsCalendarDate(dateFrom) || !checkIsCalendarDate(dateTo)) {
    return undefined;
  }

  if (dateTo < dateFrom) {
    return undefined;
  }

  if (![dateFrom, dateTo].map(getPeriodFromDate).every(checkIsSelectablePeriod)) {
    return undefined;
  }

  return { dateFrom, dateTo };
};

const parseType = (value: string | undefined): TransactionType | undefined =>
  TRANSACTION_TYPE_LIST.find((type) => type === value);

export const parseDashboardSearchParams = async (
  transactionsApi: TransactionsApi,
  searchParams: RawSearchParams,
  locale: string,
): Promise<DashboardSearchParams> => {
  const type = parseType(normalizeSearchParam(searchParams[TYPE_SEARCH_PARAM]));
  const range = parseRange(
    normalizeSearchParam(searchParams[DATE_FROM_SEARCH_PARAM]),
    normalizeSearchParam(searchParams[DATE_TO_SEARCH_PARAM]),
  );

  if (range !== undefined) {
    return { dateFrom: range.dateFrom, dateTo: range.dateTo, type };
  }

  const defaultRange = getMonthDateRange(
    parsePeriod(await resolveDefaultPeriod(transactionsApi, undefined, locale)),
  );

  return { dateFrom: defaultRange.dateFrom, dateTo: defaultRange.dateTo, type };
};
