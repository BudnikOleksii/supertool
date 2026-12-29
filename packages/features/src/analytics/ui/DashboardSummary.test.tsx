import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import type { AnalyticsApi } from '@supertool/core/src/ports/backend-api';
import { formatAmount } from '@supertool/core/src/primitives/money/format-amount';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import { DashboardSummary } from './DashboardSummary';

vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: string) => key,
}));

vi.mock('./DashboardSummary.module.scss', () => ({
  default: new Proxy({}, { get: (_target, key) => key }),
}));

vi.mock('server-only', () => ({}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect: vi.fn() }));

const getMonthlySummary = vi.fn<AnalyticsApi['getMonthlySummary']>();

const renderDashboardSummary = DashboardSummary;

const LOCALE = 'en';
const DATE_FROM = '2025-02-01';
const DATE_TO = '2025-02-28';
const ANALYTICS_API = createFakeBackendApi({ analytics: { getMonthlySummary } }).analytics;
const FAILURE = new AppError({ code: UNKNOWN_ERROR_CODE, message: 'The API request failed' });
const RANGE = { analyticsApi: ANALYTICS_API, dateFrom: DATE_FROM, dateTo: DATE_TO, locale: LOCALE };

describe('DashboardSummary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders income, expense and net formatted in the default currency', async () => {
    getMonthlySummary.mockResolvedValue({
      income: '300.00',
      expense: '120.50',
      net: '179.50',
      currency: 'USD',
    });

    render(await renderDashboardSummary(RANGE));

    expect(screen.getByText(formatAmount('300.00', 'USD', LOCALE))).toBeTruthy();
    expect(screen.getByText(formatAmount('120.50', 'USD', LOCALE))).toBeTruthy();
    expect(screen.getByText(formatAmount('179.50', 'USD', LOCALE))).toBeTruthy();
    expect(screen.queryByRole('heading')).toBeNull();
  });

  it('renders a negative net with the deficit (expense) styling', async () => {
    getMonthlySummary.mockResolvedValue({
      income: '100.00',
      expense: '142.50',
      net: '-42.50',
      currency: 'USD',
    });

    render(await renderDashboardSummary(RANGE));

    const netElement = screen.getByText(formatAmount('-42.50', 'USD', LOCALE));

    expect(netElement.className).toContain('expense');
  });

  it('renders a positive net with the surplus (income) styling', async () => {
    getMonthlySummary.mockResolvedValue({
      income: '300.00',
      expense: '120.50',
      net: '179.50',
      currency: 'USD',
    });

    render(await renderDashboardSummary(RANGE));

    const netElement = screen.getByText(formatAmount('179.50', 'USD', LOCALE));

    expect(netElement.className).toContain('income');
  });

  it('asks for the figures of the range', async () => {
    getMonthlySummary.mockResolvedValue({
      income: '0.00',
      expense: '0.00',
      net: '0.00',
      currency: 'USD',
    });

    render(await renderDashboardSummary(RANGE));

    expect(getMonthlySummary).toHaveBeenCalledExactlyOnceWith({
      dateFrom: '2025-02-01',
      dateTo: '2025-02-28',
    });
  });

  it('renders the empty state when the user has no default currency', async () => {
    getMonthlySummary.mockResolvedValue({
      income: '0.00',
      expense: '0.00',
      net: '0.00',
      currency: '',
    });

    render(await renderDashboardSummary(RANGE));

    screen.getByRole('heading', { level: 2, name: 'empty.title' });
  });

  it('renders the empty state when the month has no activity', async () => {
    getMonthlySummary.mockResolvedValue({
      income: '0.00',
      expense: '0.00',
      net: '0.00',
      currency: 'USD',
    });

    render(await renderDashboardSummary(RANGE));

    screen.getByRole('heading', { level: 2, name: 'empty.title' });
  });

  it('renders the error state when the summary request fails', async () => {
    getMonthlySummary.mockRejectedValue(FAILURE);

    render(await renderDashboardSummary(RANGE));

    screen.getByRole('heading', { level: 2, name: 'error.title' });
  });
});
