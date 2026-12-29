import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { DailySpendingDayDto } from '@supertool/core/src/api-contract/types.gen';
import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import type { AnalyticsApi } from '@supertool/core/src/ports/backend-api';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import { DashboardDailySpending } from './DashboardDailySpending';

vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: string) => key,
}));

vi.mock('./DashboardDailySpending.module.scss', () => ({
  default: new Proxy({}, { get: (_target, key) => key }),
}));

vi.mock('next/dynamic', () => ({
  default: () => (props: { chartData: { label: string; value: number }[] }) => (
    <div data-testid="chart">
      {props.chartData.map((datum) => (
        <span key={datum.label} data-testid="chart-label" data-value={datum.value}>
          {datum.label}
        </span>
      ))}
    </div>
  ),
}));

vi.mock('server-only', () => ({}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect: vi.fn() }));

const getDailySpending = vi.fn<AnalyticsApi['getDailySpending']>();

const renderWidget = DashboardDailySpending;

const LOCALE = 'en';
const ANALYTICS_API = createFakeBackendApi({ analytics: { getDailySpending } }).analytics;
const FAILURE = new AppError({ code: UNKNOWN_ERROR_CODE, message: 'The API request failed' });
const RANGE = {
  analyticsApi: ANALYTICS_API,
  dateFrom: '2025-02-01',
  dateTo: '2025-02-28',
  locale: LOCALE,
};

const DAY_OFFSET = 1;
const MONTH_INDEX_OFFSET = 1;
const ZERO_AMOUNT = '0.00';
const ZERO_COUNT = 0;
const ONE_COUNT = 1;

const buildDays = (...totalList: string[]): DailySpendingDayDto[] =>
  totalList.map((total, index) => ({
    date: `2025-02-0${index + DAY_OFFSET}`,
    total,
    transactionCount: total === ZERO_AMOUNT ? ZERO_COUNT : ONE_COUNT,
  }));

const getDayLabel = (date: string, locale: string): string => {
  const [yearPart, monthPart, dayPart] = date.split('-');
  const parsedDate = new Date(
    Number(yearPart),
    Number(monthPart) - MONTH_INDEX_OFFSET,
    Number(dayPart),
  );

  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(parsedDate);
};

describe('DashboardDailySpending', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('maps each day to a chart datum with a localized label and numeric value', async () => {
    getDailySpending.mockResolvedValue({
      days: buildDays('42.00', '10.50'),
      totalExpense: '52.50',
      currency: 'USD',
    });

    render(await renderWidget(RANGE));

    const labelNodeList = screen.getAllByTestId('chart-label');
    expect(labelNodeList.map((node) => node.textContent)).toEqual([
      getDayLabel('2025-02-01', LOCALE),
      getDayLabel('2025-02-02', LOCALE),
    ]);
    expect(labelNodeList.map((node) => node.getAttribute('data-value'))).toEqual(['42', '10.5']);
    screen.getByRole('heading', { level: 2, name: 'title' });
  });

  it('localizes the day labels for the Ukrainian locale', async () => {
    getDailySpending.mockResolvedValue({
      days: buildDays('42.00'),
      totalExpense: '42.00',
      currency: 'UAH',
    });

    render(await renderWidget({ ...RANGE, locale: 'uk' }));

    const [label] = screen.getAllByTestId('chart-label');
    expect(label?.textContent).toBe(getDayLabel('2025-02-01', 'uk'));
    expect(label?.textContent).not.toBe(getDayLabel('2025-02-01', LOCALE));
  });

  it('asks for the figures of the range', async () => {
    getDailySpending.mockResolvedValue({ days: [], totalExpense: '0.00', currency: 'USD' });

    render(await renderWidget(RANGE));

    expect(getDailySpending).toHaveBeenCalledExactlyOnceWith({
      dateFrom: '2025-02-01',
      dateTo: '2025-02-28',
    });
  });

  it('renders the empty state when every day is zero', async () => {
    getDailySpending.mockResolvedValue({
      days: buildDays('0.00', '0.00'),
      totalExpense: '0.00',
      currency: 'USD',
    });

    render(await renderWidget(RANGE));

    screen.getByRole('heading', { level: 2, name: 'empty.title' });
    expect(screen.queryByTestId('chart')).toBeNull();
  });

  it('renders the empty state when the user has no default currency', async () => {
    getDailySpending.mockResolvedValue({ days: [], totalExpense: '0.00', currency: '' });

    render(await renderWidget(RANGE));

    screen.getByRole('heading', { level: 2, name: 'empty.title' });
  });

  it('renders the error state when the request fails', async () => {
    getDailySpending.mockRejectedValue(FAILURE);

    render(await renderWidget(RANGE));

    screen.getByRole('heading', { level: 2, name: 'error.title' });
  });
});
