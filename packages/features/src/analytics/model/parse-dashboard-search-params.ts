import type { TransactionType } from '@supertool/core/src/api-contract/types.gen';
import { normalizeSearchParam } from '@supertool/core/src/primitives/search-params/normalize-search-param';
import type { MonthDateRange } from '@supertool/entities/src/period/model/period';
import {
  checkIsSelectableDate,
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

export type RawSearchParams = Record<string, string | string[] | undefined>;

interface ParsedDashboardSearchParams {
  range: MonthDateRange | undefined;
  type: TransactionType | undefined;
}

const EMPTY_VALUE = '';

const parseBound = (value: string | string[] | undefined): string | undefined => {
  const bound = normalizeSearchParam(value);

  return bound === EMPTY_VALUE ? undefined : bound;
};

const checkIsAcceptedBound = (bound: string | undefined): boolean =>
  bound === undefined || checkIsSelectableDate(bound);

const parseRange = (
  dateFrom: string | undefined,
  dateTo: string | undefined,
): MonthDateRange | undefined => {
  const givenDate = dateFrom ?? dateTo;

  if (givenDate === undefined || !checkIsAcceptedBound(dateFrom) || !checkIsAcceptedBound(dateTo)) {
    return undefined;
  }

  const monthOfGivenDate = getMonthDateRange(parsePeriod(getPeriodFromDate(givenDate)));
  const range = {
    dateFrom: dateFrom ?? monthOfGivenDate.dateFrom,
    dateTo: dateTo ?? monthOfGivenDate.dateTo,
  };

  return range.dateTo < range.dateFrom ? undefined : range;
};

const parseType = (value: string | undefined): TransactionType | undefined =>
  TRANSACTION_TYPE_LIST.find((type) => type === value);

export const parseDashboardSearchParams = (
  searchParams: RawSearchParams,
): ParsedDashboardSearchParams => ({
  range: parseRange(
    parseBound(searchParams[DATE_FROM_SEARCH_PARAM]),
    parseBound(searchParams[DATE_TO_SEARCH_PARAM]),
  ),
  type: parseType(normalizeSearchParam(searchParams[TYPE_SEARCH_PARAM])),
});
