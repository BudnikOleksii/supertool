import { afterEach, describe, expect, it, vi } from 'vitest';

import type {
  CategoryBreakdownResponseDto,
  DailySpendingResponseDto,
  MonthlySummaryResponseDto,
  TopCategoriesResponseDto,
  TrendResponseDto,
} from '@supertool/core/src/api-contract/types.gen';
import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { AnalyticsApi } from '@supertool/core/src/ports/backend-api';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import { fetchCategoryBreakdown } from './fetch-category-breakdown';
import { fetchDailySpending } from './fetch-daily-spending';
import { fetchMonthlySummary } from './fetch-monthly-summary';
import { fetchMonthlyTrend } from './fetch-monthly-trend';
import { fetchTopCategories } from './fetch-top-categories';

const { redirect } = vi.hoisted(() => ({ redirect: vi.fn() }));

vi.mock('server-only', () => ({}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect }));

const LOCALE = 'uk';
const RANGE = { dateFrom: '2025-02-01', dateTo: '2025-02-28' };
const TOP_CATEGORIES_QUERY = { ...RANGE, limit: 5 };

const SUMMARY: MonthlySummaryResponseDto = {
  income: '300.00',
  expense: '120.50',
  net: '179.50',
  currency: 'USD',
};
const BREAKDOWN: CategoryBreakdownResponseDto = {
  breakdown: [{ categoryId: 'cat-1', categoryName: 'Groceries', total: '42.00', share: 100 }],
  totalExpense: '42.00',
  currency: 'USD',
};
const TREND: TrendResponseDto = {
  trend: [{ month: '2025-02', income: '300.00', expense: '120.50' }],
  currency: 'USD',
};
const DAILY_SPENDING: DailySpendingResponseDto = {
  days: [{ date: '2025-02-01', total: '42.00', transactionCount: 3 }],
  totalExpense: '42.00',
  currency: 'USD',
};
const TOP_CATEGORIES: TopCategoriesResponseDto = {
  categories: [
    {
      rank: 1,
      categoryId: 'cat-1',
      categoryName: 'Groceries',
      total: '420.00',
      share: 70,
      transactionCount: 12,
    },
  ],
  totalExpense: '600.00',
  currency: 'USD',
};

const FAILURE = new AppError({ code: UNKNOWN_ERROR_CODE, message: 'The API request failed' });
const SIGNED_OUT = new AppError({ code: ErrorCode.Unauthorized, message: 'No session' });
const DEFECT = new TypeError('A defect in the code');

interface ReaderCase {
  name: string;
  method: keyof AnalyticsApi;
  read: (analyticsApi: AnalyticsApi) => Promise<unknown>;
  query: unknown;
  answer: unknown;
  result: unknown;
}

const READER_CASE_LIST: ReaderCase[] = [
  {
    name: 'fetchMonthlySummary',
    method: 'getMonthlySummary',
    read: (analyticsApi) => fetchMonthlySummary(analyticsApi, RANGE, LOCALE),
    query: RANGE,
    answer: SUMMARY,
    result: { status: 'success', summary: SUMMARY },
  },
  {
    name: 'fetchCategoryBreakdown',
    method: 'getCategoryBreakdown',
    read: (analyticsApi) => fetchCategoryBreakdown(analyticsApi, RANGE, LOCALE),
    query: RANGE,
    answer: BREAKDOWN,
    result: { status: 'success', breakdown: BREAKDOWN },
  },
  {
    name: 'fetchMonthlyTrend',
    method: 'getMonthlyTrend',
    read: (analyticsApi) => fetchMonthlyTrend(analyticsApi, RANGE, LOCALE),
    query: RANGE,
    answer: TREND,
    result: { status: 'success', trend: TREND },
  },
  {
    name: 'fetchDailySpending',
    method: 'getDailySpending',
    read: (analyticsApi) => fetchDailySpending(analyticsApi, RANGE, LOCALE),
    query: RANGE,
    answer: DAILY_SPENDING,
    result: { status: 'success', dailySpending: DAILY_SPENDING },
  },
  {
    name: 'fetchTopCategories',
    method: 'getTopCategories',
    read: (analyticsApi) => fetchTopCategories(analyticsApi, TOP_CATEGORIES_QUERY, LOCALE),
    query: TOP_CATEGORIES_QUERY,
    answer: TOP_CATEGORIES,
    result: { status: 'success', topCategories: TOP_CATEGORIES },
  },
];

const callApi = vi.fn();

const prepareAnalyticsApi = (method: keyof AnalyticsApi): AnalyticsApi =>
  createFakeBackendApi({ analytics: { [method]: callApi } }).analytics;

describe('the analytics readers', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it.each(READER_CASE_LIST)(
    '$name forwards the query and returns the data',
    async ({ method, read, query, answer, result }) => {
      callApi.mockResolvedValue(answer);

      expect(await read(prepareAnalyticsApi(method))).toEqual(result);
      expect(callApi).toHaveBeenCalledExactlyOnceWith(query);
    },
  );

  it.each(READER_CASE_LIST)(
    '$name reports a failed read instead of an empty answer',
    async ({ method, read }) => {
      callApi.mockRejectedValue(FAILURE);

      expect(await read(prepareAnalyticsApi(method))).toEqual({ status: 'error' });
      expect(redirect).not.toHaveBeenCalled();
    },
  );

  it.each(READER_CASE_LIST)(
    '$name sends a signed-out user to sign-in in the current language',
    async ({ method, read }) => {
      callApi.mockRejectedValue(SIGNED_OUT);

      await read(prepareAnalyticsApi(method));

      expect(redirect).toHaveBeenCalledExactlyOnceWith({ href: '/sign-in', locale: LOCALE });
    },
  );

  it.each(READER_CASE_LIST)('$name does not hide a defect', async ({ method, read }) => {
    callApi.mockRejectedValue(DEFECT);

    await expect(read(prepareAnalyticsApi(method))).rejects.toBe(DEFECT);
  });
});
