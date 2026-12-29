import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import type { AnalyticsApi } from '@supertool/core/src/ports/backend-api';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import { DashboardTrend } from './DashboardTrend';

vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: string) => key,
}));

vi.mock('./DashboardTrend.module.scss', () => ({
  default: new Proxy({}, { get: (_target, key) => key }),
}));

vi.mock('next/dynamic', () => ({
  default: () => (props: { chartData: { label: string }[] }) => (
    <div data-testid="chart">
      {props.chartData.map((datum) => (
        <span key={datum.label} data-testid="chart-label">
          {datum.label}
        </span>
      ))}
    </div>
  ),
}));

vi.mock('server-only', () => ({}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect: vi.fn() }));

const getMonthlyTrend = vi.fn<AnalyticsApi['getMonthlyTrend']>();

const renderDashboardTrend = DashboardTrend;

const LOCALE = 'en';
const DATE_TO = '2025-02-28';
const ANALYTICS_API = createFakeBackendApi({ analytics: { getMonthlyTrend } }).analytics;
const FAILURE = new AppError({ code: UNKNOWN_ERROR_CODE, message: 'The API request failed' });
const RANGE = { analyticsApi: ANALYTICS_API, dateTo: DATE_TO, locale: LOCALE };
const UK_RANGE = { ...RANGE, locale: 'uk' };
const MONTH_COUNT = 12;
const FIRST_INDEX = 0;
const INDEX_TO_MONTH = 1;
const MONTH_PAD = 2;
const SAMPLE_YEAR = 2024;
const JANUARY_MONTH_INDEX = 0;
const FIRST_DAY_OF_MONTH = 1;

const buildTrendList = (
  firstIncome: string,
  firstExpense: string,
): { month: string; income: string; expense: string }[] =>
  [...Array(MONTH_COUNT).keys()].map((index) => ({
    month: `${SAMPLE_YEAR}-${String(index + INDEX_TO_MONTH).padStart(MONTH_PAD, '0')}`,
    income: index === FIRST_INDEX ? firstIncome : '0.00',
    expense: index === FIRST_INDEX ? firstExpense : '0.00',
  }));

const getMonthLabel = (locale: string): string =>
  new Intl.DateTimeFormat(locale, { month: 'short', year: '2-digit' }).format(
    new Date(SAMPLE_YEAR, JANUARY_MONTH_INDEX, FIRST_DAY_OF_MONTH),
  );

describe('DashboardTrend', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders the chart with one data point per month and a localized first month label', async () => {
    getMonthlyTrend.mockResolvedValue({
      trend: buildTrendList('100.00', '40.00'),
      currency: 'USD',
    });

    render(await renderDashboardTrend(RANGE));

    const labelList = screen.getAllByTestId('chart-label').map((node) => node.textContent);
    expect(labelList).toHaveLength(MONTH_COUNT);
    screen.getByRole('heading', { level: 2, name: 'title' });
    expect(labelList[FIRST_INDEX]).toBe(getMonthLabel(LOCALE));
  });

  it('localizes the month labels for the Ukrainian locale', async () => {
    getMonthlyTrend.mockResolvedValue({
      trend: buildTrendList('100.00', '40.00'),
      currency: 'UAH',
    });

    render(await renderDashboardTrend(UK_RANGE));

    const labelList = screen.getAllByTestId('chart-label').map((node) => node.textContent);
    expect(labelList[FIRST_INDEX]).toBe(getMonthLabel('uk'));
    expect(labelList[FIRST_INDEX]).not.toBe(getMonthLabel(LOCALE));
  });

  it('asks for the twelve months that end with the month of dateTo', async () => {
    getMonthlyTrend.mockResolvedValue({ trend: [], currency: 'USD' });

    render(await renderDashboardTrend(RANGE));

    expect(getMonthlyTrend).toHaveBeenCalledExactlyOnceWith({
      dateFrom: '2024-03-01',
      dateTo: '2025-02-28',
    });
  });

  it('renders the empty state when every month is zero', async () => {
    getMonthlyTrend.mockResolvedValue({ trend: buildTrendList('0.00', '0.00'), currency: 'USD' });

    render(await renderDashboardTrend(RANGE));

    screen.getByRole('heading', { level: 2, name: 'empty.title' });
    expect(screen.queryByTestId('chart')).toBeNull();
  });

  it('renders the empty state when the user has no default currency', async () => {
    getMonthlyTrend.mockResolvedValue({ trend: [], currency: '' });

    render(await renderDashboardTrend(RANGE));

    screen.getByRole('heading', { level: 2, name: 'empty.title' });
  });

  it('renders the error state when the trend request fails', async () => {
    getMonthlyTrend.mockRejectedValue(FAILURE);

    render(await renderDashboardTrend(RANGE));

    screen.getByRole('heading', { level: 2, name: 'error.title' });
  });
});
