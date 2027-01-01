import type { MonthDateRange } from './period';

import { getMonthDateRange, parsePeriod } from './period';
import { ALL_MONTHS_SEARCH_PARAM, PERIOD_SEARCH_PARAM } from './search-params';

export interface ListPeriod {
  period: string;
  isAllMonths: boolean;
}

const ALL_MONTHS_ON = 'true';

export const checkIsAllMonths = (value: string | null | undefined): boolean =>
  value === ALL_MONTHS_ON;

export const getListDateRange = ({ period, isAllMonths }: ListPeriod): Partial<MonthDateRange> =>
  isAllMonths ? {} : getMonthDateRange(parsePeriod(period));

export const buildPeriodQuery = ({ period, isAllMonths }: ListPeriod): Record<string, string> => ({
  [PERIOD_SEARCH_PARAM]: period,
  ...(isAllMonths ? { [ALL_MONTHS_SEARCH_PARAM]: ALL_MONTHS_ON } : {}),
});
