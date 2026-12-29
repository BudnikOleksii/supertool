import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import type { AnalyticsApi } from '@supertool/core/src/ports/backend-api';
import { formatAmount } from '@supertool/core/src/primitives/money/format-amount';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import { DashboardBreakdown } from './DashboardBreakdown';

vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: string) => key,
}));

vi.mock('./DashboardBreakdown.module.scss', () => ({
  default: new Proxy({}, { get: (_target, key) => key }),
}));

vi.mock('server-only', () => ({}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect: vi.fn() }));

const getCategoryBreakdown = vi.fn<AnalyticsApi['getCategoryBreakdown']>();

const renderDashboardBreakdown = DashboardBreakdown;

const LOCALE = 'en';
const DATE_FROM = '2025-02-01';
const DATE_TO = '2025-02-28';
const ANALYTICS_API = createFakeBackendApi({ analytics: { getCategoryBreakdown } }).analytics;
const FAILURE = new AppError({ code: UNKNOWN_ERROR_CODE, message: 'The API request failed' });
const RANGE = { analyticsApi: ANALYTICS_API, dateFrom: DATE_FROM, dateTo: DATE_TO, locale: LOCALE };

describe('DashboardBreakdown', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders the categories ordered by amount with formatted totals', async () => {
    getCategoryBreakdown.mockResolvedValue({
      breakdown: [
        { categoryId: 'cat-1', categoryName: 'Groceries', total: '420.00', share: 70 },
        { categoryId: 'cat-2', categoryName: 'Transport', total: '180.00', share: 30 },
      ],
      totalExpense: '600.00',
      currency: 'USD',
    });

    const { container } = render(await renderDashboardBreakdown(RANGE));

    expect(screen.getByText('Groceries')).toBeTruthy();
    expect(screen.getByText('Transport')).toBeTruthy();
    screen.getByRole('heading', { level: 2, name: 'title' });
    expect(screen.getByText(formatAmount('420.00', 'USD', LOCALE))).toBeTruthy();
    expect(screen.getByText(formatAmount('180.00', 'USD', LOCALE))).toBeTruthy();

    const nameList = [...container.querySelectorAll('.name')].map((node) => node.textContent);
    expect(nameList).toEqual(['Groceries', 'Transport']);
  });

  it('reflects each share as the bar fill width custom property', async () => {
    getCategoryBreakdown.mockResolvedValue({
      breakdown: [
        { categoryId: 'cat-1', categoryName: 'Groceries', total: '420.00', share: 70 },
        { categoryId: 'cat-2', categoryName: 'Transport', total: '180.00', share: 30 },
      ],
      totalExpense: '600.00',
      currency: 'USD',
    });

    const { container } = render(await renderDashboardBreakdown(RANGE));

    const barWidthList = [...container.querySelectorAll<HTMLElement>('.barFill')].map((node) =>
      node.style.getPropertyValue('--bar-width'),
    );
    expect(barWidthList).toEqual(['70%', '30%']);
  });

  it('asks for the figures of the range', async () => {
    getCategoryBreakdown.mockResolvedValue({
      breakdown: [],
      totalExpense: '0.00',
      currency: 'USD',
    });

    render(await renderDashboardBreakdown(RANGE));

    expect(getCategoryBreakdown).toHaveBeenCalledExactlyOnceWith({
      dateFrom: '2025-02-01',
      dateTo: '2025-02-28',
    });
  });

  it('renders the empty state when there are no expenses', async () => {
    getCategoryBreakdown.mockResolvedValue({
      breakdown: [],
      totalExpense: '0.00',
      currency: 'USD',
    });

    render(await renderDashboardBreakdown(RANGE));

    screen.getByRole('heading', { level: 2, name: 'empty.title' });
  });

  it('renders the empty state when the user has no default currency', async () => {
    getCategoryBreakdown.mockResolvedValue({
      breakdown: [{ categoryId: 'cat-1', categoryName: 'Groceries', total: '1.00', share: 100 }],
      totalExpense: '1.00',
      currency: '',
    });

    render(await renderDashboardBreakdown(RANGE));

    screen.getByRole('heading', { level: 2, name: 'empty.title' });
  });

  it('renders the error state when the breakdown request fails', async () => {
    getCategoryBreakdown.mockRejectedValue(FAILURE);

    render(await renderDashboardBreakdown(RANGE));

    screen.getByRole('heading', { level: 2, name: 'error.title' });
  });
});
