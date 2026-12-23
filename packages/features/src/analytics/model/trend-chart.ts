import type { TrendMonthDto } from '@supertool/core/src/api-contract/types.gen';
import type { MonthDateRange } from '@supertool/entities/src/period/model/period';
import {
  checkIsValidPeriod,
  getPeriodFromDate,
  getTrailingMonthsRange,
  parsePeriod,
} from '@supertool/entities/src/period/model/period';

import { checkIsZeroAmount } from './amount';

export const TREND_SERIES = { income: 'income', expense: 'expense' } as const;

export interface TrendChartDatum {
  label: string;
  income: number;
  expense: number;
  incomeAmount: string;
  expenseAmount: string;
}

const TRAILING_MONTHS = 12;
const MONTH_INDEX_OFFSET = 1;
const FIRST_DAY_OF_MONTH = 1;

export const getTrendRange = (dateTo: string): MonthDateRange =>
  getTrailingMonthsRange(parsePeriod(getPeriodFromDate(dateTo)), TRAILING_MONTHS);

export const formatMonthLabel = (period: string, locale: string): string => {
  if (!checkIsValidPeriod(period)) {
    return period;
  }

  const { year, month } = parsePeriod(period);
  const firstDay = new Date(year, month - MONTH_INDEX_OFFSET, FIRST_DAY_OF_MONTH);

  return new Intl.DateTimeFormat(locale, { month: 'short', year: '2-digit' }).format(firstDay);
};

export const checkIsEmptyTrend = (monthList: TrendMonthDto[]): boolean =>
  monthList.every(({ income, expense }) => checkIsZeroAmount(income) && checkIsZeroAmount(expense));

export const prepareTrendChartData = (
  monthList: TrendMonthDto[],
  locale: string,
): TrendChartDatum[] =>
  monthList.map(({ month, income, expense }) => ({
    label: formatMonthLabel(month, locale),
    income: Number(income),
    expense: Number(expense),
    incomeAmount: income,
    expenseAmount: expense,
  }));

export const getTrendAmount = (datum: TrendChartDatum, dataKey: unknown): string =>
  dataKey === TREND_SERIES.income ? datum.incomeAmount : datum.expenseAmount;
