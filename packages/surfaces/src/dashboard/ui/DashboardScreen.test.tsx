import type { ReactElement, ReactNode } from 'react';

import { screen } from '@testing-library/react';
import { Children, isValidElement } from 'react';
import { prerender } from 'react-dom/static';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { AnalyticsApi, TransactionsApi } from '@supertool/core/src/ports/backend-api';
import { getTrendRange } from '@supertool/features/src/analytics/model/trend-chart';
import { DashboardSummary } from '@supertool/features/src/analytics/ui/DashboardSummary';
import { DashboardTrend } from '@supertool/features/src/analytics/ui/DashboardTrend';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import { DashboardScreen } from './DashboardScreen';

vi.mock('server-only', () => ({}));

vi.mock('next-intl', () => ({
  useTranslations: (namespace: string) => (key: string) => `${namespace}.${key}`,
}));

vi.mock('next-intl/server', () => ({
  getTranslations: async (namespace: string) => (key: string) => `${namespace}.${key}`,
}));

vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams() }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: () => null,
  redirect: vi.fn(),
  usePathname: () => '/dashboard',
  useRouter: () => ({ replace: vi.fn() }),
}));

const getMonthlySummary = vi.fn<AnalyticsApi['getMonthlySummary']>();
const getTopCategories = vi.fn<AnalyticsApi['getTopCategories']>();
const getCategoryBreakdown = vi.fn<AnalyticsApi['getCategoryBreakdown']>();
const getDailySpending = vi.fn<AnalyticsApi['getDailySpending']>();
const getMonthlyTrend = vi.fn<AnalyticsApi['getMonthlyTrend']>();
const findAll = vi.fn<TransactionsApi['findAll']>();

const { analytics, transactions } = createFakeBackendApi({
  analytics: {
    getMonthlySummary,
    getTopCategories,
    getCategoryBreakdown,
    getDailySpending,
    getMonthlyTrend,
  },
  transactions: { findAll },
});

interface DateRange {
  dateFrom: string;
  dateTo: string;
}

const JANUARY_TO_FEBRUARY = { dateFrom: '2025-01-01', dateTo: '2025-02-28' };
const FEBRUARY = { dateFrom: '2025-02-01', dateTo: '2025-02-28' };
const FEBRUARY_TO_MARCH = { dateFrom: '2025-02-01', dateTo: '2025-03-15' };

const HOST_PROPS = { analyticsApi: analytics, transactionsApi: transactions, locale: 'en' };

const renderScreen = DashboardScreen;

interface ContainerProps {
  children?: ReactNode;
}

const checkIsContainer = (node: ReactNode): node is ReactElement<ContainerProps> =>
  isValidElement<ContainerProps>(node);

const getBoundaryKey = async (
  card: unknown,
  range: DateRange,
): Promise<string | null | undefined> => {
  const page = await renderScreen({ ...HOST_PROPS, ...range });
  const boundaryList = checkIsContainer(page) ? Children.toArray(page.props.children) : [];

  return boundaryList
    .filter(checkIsContainer)
    .find(({ props }) => checkIsContainer(props.children) && props.children.type === card)?.key;
};

describe('DashboardScreen: when a card starts again', () => {
  it('keeps the trend on the screen while its months stay the same', async () => {
    const trendKey = await getBoundaryKey(DashboardTrend, FEBRUARY);

    expect(trendKey).toEqual(expect.any(String));
    expect(await getBoundaryKey(DashboardTrend, JANUARY_TO_FEBRUARY)).toBe(trendKey);
    expect(await getBoundaryKey(DashboardTrend, FEBRUARY_TO_MARCH)).not.toBe(trendKey);
  });

  it('starts the summary again when either date changes', async () => {
    const summaryKey = await getBoundaryKey(DashboardSummary, FEBRUARY);

    expect(summaryKey).toEqual(expect.any(String));
    expect(await getBoundaryKey(DashboardSummary, JANUARY_TO_FEBRUARY)).not.toBe(summaryKey);
  });
});

const NO_FIGURES = { income: '0.00', expense: '0.00', net: '0.00', currency: 'UAH' };
const NO_TRANSACTIONS = { data: [], meta: { page: 1, limit: 5, total: 0 } };

const renderToDocument = async (): Promise<void> => {
  const { prelude } = await prerender(
    <DashboardScreen {...HOST_PROPS} {...FEBRUARY} type="expense" />,
  );

  document.body.innerHTML = await new Response(prelude).text();
};

describe('DashboardScreen', () => {
  beforeEach(() => {
    getMonthlySummary.mockResolvedValue(NO_FIGURES);
    getTopCategories.mockResolvedValue({ categories: [], totalExpense: '0.00', currency: 'UAH' });
    getCategoryBreakdown.mockResolvedValue({
      breakdown: [],
      totalExpense: '0.00',
      currency: 'UAH',
    });
    getDailySpending.mockResolvedValue({ days: [], totalExpense: '0.00', currency: 'UAH' });
    getMonthlyTrend.mockResolvedValue({ trend: [], currency: 'UAH' });
    findAll.mockResolvedValue(NO_TRANSACTIONS);
  });

  afterEach(() => {
    document.body.replaceChildren();
    vi.resetAllMocks();
  });

  it('shows the title, the filters and the six cards in their order', async () => {
    await renderToDocument();

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('dashboardSurface.title');
    expect(screen.getByLabelText('analytics.filters.dateFrom')).toHaveProperty(
      'value',
      FEBRUARY.dateFrom,
    );
    expect(screen.getByLabelText('analytics.filters.dateTo')).toHaveProperty(
      'value',
      FEBRUARY.dateTo,
    );
    screen.getByText('analytics.filters.typeExpense');
    expect(
      screen.getAllByText(/^analytics\..*empty\.title$/u).map(({ textContent }) => textContent),
    ).toEqual([
      'analytics.empty.title',
      'analytics.topCategories.empty.title',
      'analytics.breakdown.empty.title',
      'analytics.dailySpending.empty.title',
      'analytics.trend.empty.title',
      'analytics.recentTransactions.empty.title',
    ]);
  });

  it('asks for the figures of its range, the months of the trend and the chosen type', async () => {
    await renderToDocument();

    expect(getMonthlySummary).toHaveBeenCalledExactlyOnceWith(FEBRUARY);
    expect(getTopCategories).toHaveBeenCalledExactlyOnceWith(expect.objectContaining(FEBRUARY));
    expect(getCategoryBreakdown).toHaveBeenCalledExactlyOnceWith(FEBRUARY);
    expect(getDailySpending).toHaveBeenCalledExactlyOnceWith(FEBRUARY);
    expect(getMonthlyTrend).toHaveBeenCalledExactlyOnceWith(getTrendRange(FEBRUARY.dateTo));
    expect(findAll).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ ...FEBRUARY, type: 'expense' }),
    );
  });
});
