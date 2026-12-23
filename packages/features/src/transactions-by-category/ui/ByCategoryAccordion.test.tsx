import type { ReactNode } from 'react';

import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ByCategoryNodeDto } from '@supertool/core/src/api-contract/types.gen';
import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import type { AnalyticsApi } from '@supertool/core/src/ports/backend-api';
import { formatAmount } from '@supertool/core/src/primitives/money/format-amount';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import { ByCategoryAccordion } from './ByCategoryAccordion';

vi.mock('next-intl/server', () => ({
  getTranslations: async () =>
    Object.assign(
      (key: string, values?: Record<string, unknown>) =>
        values && 'count' in values ? `count:${String(values.count)}` : key,
      { has: () => true },
    ),
}));

vi.mock('./ByCategoryAccordion.module.scss', () => ({
  default: new Proxy({}, { get: (_target, key) => key }),
}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: ({ children }: { children: ReactNode }) => <a href="#test">{children}</a>,
  redirect: vi.fn(),
}));

vi.mock('server-only', () => ({}));

const getByCategory = vi.fn<AnalyticsApi['getByCategory']>();
const ANALYTICS_API = createFakeBackendApi({ analytics: { getByCategory } }).analytics;
const FAILURE = new AppError({ code: UNKNOWN_ERROR_CODE, message: 'The API request failed' });

const LOCALE = 'en';
const PROPS = {
  analyticsApi: ANALYTICS_API,
  dateFrom: '2025-02-01',
  dateTo: '2025-02-28',
  period: '2025-02',
  locale: LOCALE,
};

const renderAccordion = ByCategoryAccordion;

const buildNode = (over: Partial<ByCategoryNodeDto>): ByCategoryNodeDto => ({
  categoryId: 'id',
  categoryName: 'Name',
  parentId: null,
  type: 'expense',
  total: '0.00',
  transactionCount: 0,
  ...over,
});

const CATEGORY_LIST: ByCategoryNodeDto[] = [
  buildNode({ categoryId: 'p1', categoryName: 'Food', total: '420.00', transactionCount: 12 }),
  buildNode({
    categoryId: 'c1',
    categoryName: 'Restaurants',
    parentId: 'p1',
    total: '120.00',
    transactionCount: 4,
  }),
  buildNode({
    categoryId: 'i1',
    categoryName: 'Salary',
    type: 'income',
    total: '3000.00',
    transactionCount: 1,
  }),
];

describe('ByCategoryAccordion', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders each top-level category with its formatted total and count', async () => {
    getByCategory.mockResolvedValue({ categories: CATEGORY_LIST, currency: 'USD' });

    render(await renderAccordion(PROPS));

    expect(screen.getByText('Food')).toBeTruthy();
    expect(screen.getByText('Salary')).toBeTruthy();
    expect(screen.getByText(formatAmount('420.00', 'USD', LOCALE))).toBeTruthy();
    expect(screen.getByText(formatAmount('3000.00', 'USD', LOCALE))).toBeTruthy();
    expect(screen.getByText('count:12')).toBeTruthy();
  });

  it('reveals child categories with their own totals when a parent is expanded', async () => {
    getByCategory.mockResolvedValue({ categories: CATEGORY_LIST, currency: 'USD' });

    render(await renderAccordion(PROPS));

    fireEvent.click(screen.getByRole('button', { name: /Food/u }));

    expect(screen.getByText('Restaurants')).toBeTruthy();
    expect(screen.getByText(formatAmount('120.00', 'USD', LOCALE))).toBeTruthy();
  });

  it('renders the empty state when there are no categories', async () => {
    getByCategory.mockResolvedValue({ categories: [], currency: 'USD' });

    render(await renderAccordion(PROPS));

    expect(screen.getByText('empty.title')).toBeTruthy();
  });

  it('renders the empty state when the user has no default currency', async () => {
    getByCategory.mockResolvedValue({ categories: CATEGORY_LIST, currency: '' });

    render(await renderAccordion(PROPS));

    expect(screen.getByText('empty.title')).toBeTruthy();
  });

  it('renders the error state when the request fails', async () => {
    getByCategory.mockRejectedValue(FAILURE);

    render(await renderAccordion(PROPS));

    expect(screen.getByText('error.title')).toBeTruthy();
  });
});
