import type { ComponentProps, ReactElement, ReactNode } from 'react';
import type { PrerenderOptions } from 'react-dom/static';

import { screen, within } from '@testing-library/react';
import { Children, isValidElement } from 'react';
import { prerender } from 'react-dom/static';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import type { AnalyticsApi, TransactionsApi } from '@supertool/core/src/ports/backend-api';
import { getTrendRange } from '@supertool/features/src/analytics/model/trend-chart';
import { DashboardSummary } from '@supertool/features/src/analytics/ui/DashboardSummary';
import { DashboardTrend } from '@supertool/features/src/analytics/ui/DashboardTrend';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';
import { prepareDeferred } from '@supertool/port-fakes/src/prepare-deferred';

import { DashboardScreen } from './DashboardScreen';

vi.mock('server-only', () => ({}));

vi.mock('next-intl', () => ({
  useTranslations: (namespace: string) => (key: string) => `${namespace}.${key}`,
}));

vi.mock('next-intl/server', () => ({
  getTranslations: async (namespace: string) => (key: string) => `${namespace}.${key}`,
}));

vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams() }));

interface MockLinkProps extends Omit<ComponentProps<'a'>, 'href'> {
  href: string | { pathname: string; query: Record<string, string> };
}

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: ({ href, ...props }: MockLinkProps) => (
    <a
      {...props}
      href={
        typeof href === 'string'
          ? href
          : `${href.pathname}?${new URLSearchParams(href.query).toString()}`
      }
    />
  ),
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

const EMPTY_TITLE_REGEXP = /^analytics\..*empty\.title$/u;
const ERROR_TITLE_REGEXP = /^analytics\..*error\.title$/u;
const CARD_COUNT = 6;
const TYPE_LIST = [undefined, 'income', 'expense'] as const;
const READ_LIST = [
  getMonthlySummary,
  getTopCategories,
  getCategoryBreakdown,
  getDailySpending,
  getMonthlyTrend,
  findAll,
];

type ShownType = (typeof TYPE_LIST)[number];

const renderToDocument = async (type: ShownType, options?: PrerenderOptions): Promise<void> => {
  const { prelude } = await prerender(
    <DashboardScreen {...HOST_PROPS} {...FEBRUARY} type={type} />,
    options,
  );

  document.body.innerHTML = await new Response(prelude).text();
};

const renderPendingToDocument = async (type: ShownType): Promise<void> => {
  const controller = new AbortController();
  const rendered = renderToDocument(type, { signal: controller.signal, onError: vi.fn() });

  await vi.waitFor(() => {
    for (const read of READ_LIST) {
      expect(read).toHaveBeenCalled();
    }
  });
  controller.abort();
  await rendered;
};

const expectAddTransactionLink = (): void => {
  const header = screen.getByRole('heading', { level: 1 }).closest('header');

  if (header === null) {
    throw new Error('The title is not in a header');
  }

  const link = within(header).getByRole('link', { name: 'dashboardSurface.addTransaction' });

  expect(link.getAttribute('href')).toBe('/transactions/new');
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
    await renderToDocument('expense');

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
    expect(screen.getAllByText(EMPTY_TITLE_REGEXP).map(({ textContent }) => textContent)).toEqual([
      'analytics.empty.title',
      'analytics.topCategories.empty.title',
      'analytics.breakdown.empty.title',
      'analytics.dailySpending.empty.title',
      'analytics.trend.empty.title',
      'analytics.recentTransactions.empty.title',
    ]);
  });

  it('asks for the figures of its range, the months of the trend and the chosen type', async () => {
    await renderToDocument('expense');

    expect(getMonthlySummary).toHaveBeenCalledExactlyOnceWith(FEBRUARY);
    expect(getTopCategories).toHaveBeenCalledExactlyOnceWith(expect.objectContaining(FEBRUARY));
    expect(getCategoryBreakdown).toHaveBeenCalledExactlyOnceWith(FEBRUARY);
    expect(getDailySpending).toHaveBeenCalledExactlyOnceWith(FEBRUARY);
    expect(getMonthlyTrend).toHaveBeenCalledExactlyOnceWith(getTrendRange(FEBRUARY.dateTo));
    expect(findAll).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ ...FEBRUARY, type: 'expense' }),
    );
  });

  describe('the link to the form of a new transaction', () => {
    for (const type of TYPE_LIST) {
      it(`is in the header above empty cards with the type ${type ?? 'all'}`, async () => {
        await renderToDocument(type);

        expect(screen.getAllByText(EMPTY_TITLE_REGEXP)).toHaveLength(CARD_COUNT);
        expectAddTransactionLink();
      });
    }

    it('is in the header while the cards load', async () => {
      for (const read of READ_LIST) {
        read.mockReturnValue(prepareDeferred<never>().promise);
      }

      await renderPendingToDocument('income');

      expect(screen.queryAllByText(EMPTY_TITLE_REGEXP)).toEqual([]);
      expect(screen.queryAllByText(ERROR_TITLE_REGEXP)).toEqual([]);
      expectAddTransactionLink();
    });

    it('is in the header when every read fails', async () => {
      for (const read of READ_LIST) {
        read.mockRejectedValue(new AppError({ code: UNKNOWN_ERROR_CODE, message: 'Down' }));
      }

      await renderToDocument('income');

      expect(screen.getAllByText(ERROR_TITLE_REGEXP)).toHaveLength(CARD_COUNT);
      expectAddTransactionLink();
    });
  });
});
