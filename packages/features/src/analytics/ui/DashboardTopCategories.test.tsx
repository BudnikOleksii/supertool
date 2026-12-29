import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import type { AnalyticsApi } from '@supertool/core/src/ports/backend-api';
import { formatAmount } from '@supertool/core/src/primitives/money/format-amount';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import { DashboardTopCategories } from './DashboardTopCategories';

vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: string) => key,
}));

vi.mock('./DashboardTopCategories.module.scss', () => ({
  default: new Proxy({}, { get: (_target, key) => key }),
}));

vi.mock('server-only', () => ({}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect: vi.fn() }));

const getTopCategories = vi.fn<AnalyticsApi['getTopCategories']>();

const renderWidget = DashboardTopCategories;

const LOCALE = 'en';
const ANALYTICS_API = createFakeBackendApi({ analytics: { getTopCategories } }).analytics;
const FAILURE = new AppError({ code: UNKNOWN_ERROR_CODE, message: 'The API request failed' });
const RANGE = {
  analyticsApi: ANALYTICS_API,
  dateFrom: '2025-02-01',
  dateTo: '2025-02-28',
  locale: LOCALE,
};

describe('DashboardTopCategories', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders each ranked category with its formatted total and share', async () => {
    getTopCategories.mockResolvedValue({
      categories: [
        {
          rank: 1,
          categoryId: 'cat-1',
          categoryName: 'Groceries',
          total: '420.00',
          share: 70,
          transactionCount: 12,
        },
        {
          rank: 2,
          categoryId: 'cat-2',
          categoryName: 'Transport',
          total: '180.00',
          share: 30,
          transactionCount: 4,
        },
      ],
      totalExpense: '600.00',
      currency: 'USD',
    });

    const { container } = render(await renderWidget(RANGE));

    expect(screen.getByText('Groceries')).toBeTruthy();
    expect(screen.getByText('Transport')).toBeTruthy();
    screen.getByRole('heading', { level: 2, name: 'title' });
    expect(screen.getByText(formatAmount('420.00', 'USD', LOCALE))).toBeTruthy();
    expect(screen.getByText(formatAmount('180.00', 'USD', LOCALE))).toBeTruthy();

    const nameList = [...container.querySelectorAll('.name')].map((node) => node.textContent);
    expect(nameList).toEqual(['Groceries', 'Transport']);
  });

  it('reflects each share as the bar fill width custom property', async () => {
    getTopCategories.mockResolvedValue({
      categories: [
        {
          rank: 1,
          categoryId: 'cat-1',
          categoryName: 'Groceries',
          total: '420.00',
          share: 70,
          transactionCount: 12,
        },
        {
          rank: 2,
          categoryId: 'cat-2',
          categoryName: 'Transport',
          total: '180.00',
          share: 30,
          transactionCount: 4,
        },
      ],
      totalExpense: '600.00',
      currency: 'USD',
    });

    const { container } = render(await renderWidget(RANGE));

    const barWidthList = [...container.querySelectorAll<HTMLElement>('.barFill')].map((node) =>
      node.style.getPropertyValue('--bar-width'),
    );
    expect(barWidthList).toEqual(['70%', '30%']);
  });

  it('asks for the five top categories of the range', async () => {
    getTopCategories.mockResolvedValue({ categories: [], totalExpense: '0.00', currency: 'USD' });

    render(await renderWidget(RANGE));

    expect(getTopCategories).toHaveBeenCalledExactlyOnceWith({
      dateFrom: '2025-02-01',
      dateTo: '2025-02-28',
      limit: 5,
    });
  });

  it('renders the empty state when there are no categories', async () => {
    getTopCategories.mockResolvedValue({ categories: [], totalExpense: '0.00', currency: 'USD' });

    render(await renderWidget(RANGE));

    screen.getByRole('heading', { level: 2, name: 'empty.title' });
  });

  it('renders the empty state when the user has no default currency', async () => {
    getTopCategories.mockResolvedValue({
      categories: [
        {
          rank: 1,
          categoryId: 'cat-1',
          categoryName: 'Groceries',
          total: '1.00',
          share: 100,
          transactionCount: 1,
        },
      ],
      totalExpense: '1.00',
      currency: '',
    });

    render(await renderWidget(RANGE));

    screen.getByRole('heading', { level: 2, name: 'empty.title' });
  });

  it('renders the error state when the request fails', async () => {
    getTopCategories.mockRejectedValue(FAILURE);

    render(await renderWidget(RANGE));

    screen.getByRole('heading', { level: 2, name: 'error.title' });
  });
});
