import type { FC } from 'react';

import { useTranslations } from 'next-intl';
import { Suspense } from 'react';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import type { AnalyticsApi, TransactionsApi } from '@supertool/core/src/ports/backend-api';
import { getMaxSelectableDate } from '@supertool/entities/src/period/model/period';
import type { DashboardSearchParams } from '@supertool/features/src/analytics/api/resolve-dashboard-search-params';
import { getTrendRange } from '@supertool/features/src/analytics/model/trend-chart';
import { DashboardBreakdown } from '@supertool/features/src/analytics/ui/DashboardBreakdown';
import { DashboardBreakdownSkeleton } from '@supertool/features/src/analytics/ui/DashboardBreakdownSkeleton';
import { DashboardDailySpending } from '@supertool/features/src/analytics/ui/DashboardDailySpending';
import { DashboardDailySpendingSkeleton } from '@supertool/features/src/analytics/ui/DashboardDailySpendingSkeleton';
import { DashboardFilters } from '@supertool/features/src/analytics/ui/DashboardFilters';
import { DashboardRecentTransactions } from '@supertool/features/src/analytics/ui/DashboardRecentTransactions';
import { DashboardRecentTransactionsSkeleton } from '@supertool/features/src/analytics/ui/DashboardRecentTransactionsSkeleton';
import { DashboardSummary } from '@supertool/features/src/analytics/ui/DashboardSummary';
import { DashboardSummarySkeleton } from '@supertool/features/src/analytics/ui/DashboardSummarySkeleton';
import { DashboardTopCategories } from '@supertool/features/src/analytics/ui/DashboardTopCategories';
import { DashboardTopCategoriesSkeleton } from '@supertool/features/src/analytics/ui/DashboardTopCategoriesSkeleton';
import { DashboardTrend } from '@supertool/features/src/analytics/ui/DashboardTrend';
import { DashboardTrendSkeleton } from '@supertool/features/src/analytics/ui/DashboardTrendSkeleton';
import { Link } from '@supertool/lib/src/i18n-navigation/navigation';
import { Button } from '@supertool/ui/src/button/Button';
import { Typography } from '@supertool/ui/src/typography/Typography';

import styles from './DashboardScreen.module.scss';

interface Props extends DashboardSearchParams {
  analyticsApi: AnalyticsApi;
  transactionsApi: TransactionsApi;
  locale: string;
}

const summaryFallback = <DashboardSummarySkeleton />;
const topCategoriesFallback = <DashboardTopCategoriesSkeleton />;
const breakdownFallback = <DashboardBreakdownSkeleton />;
const dailySpendingFallback = <DashboardDailySpendingSkeleton />;
const trendFallback = <DashboardTrendSkeleton />;
const recentTransactionsFallback = <DashboardRecentTransactionsSkeleton />;

export const DashboardScreen: FC<Props> = ({
  analyticsApi,
  transactionsApi,
  dateFrom,
  dateTo,
  type,
  locale,
}) => {
  const translate = useTranslations(I18N_NAMESPACE.dashboardSurface);
  const rangeKey = `${dateFrom}-${dateTo}`;

  return (
    <section className={styles.container}>
      <header className={styles.header}>
        <Typography variant="title-l" tag="h1">
          {translate('title')}
        </Typography>
        <Button component={Link} href={ROUTES.transactionsNew} className={styles.addTransaction}>
          {translate('addTransaction')}
        </Button>
      </header>
      <DashboardFilters
        dateFrom={dateFrom}
        dateTo={dateTo}
        maxDate={getMaxSelectableDate()}
        type={type}
      />
      <Suspense key={`summary-${rangeKey}`} fallback={summaryFallback}>
        <DashboardSummary
          analyticsApi={analyticsApi}
          dateFrom={dateFrom}
          dateTo={dateTo}
          locale={locale}
        />
      </Suspense>
      <Suspense key={`top-categories-${rangeKey}`} fallback={topCategoriesFallback}>
        <DashboardTopCategories
          analyticsApi={analyticsApi}
          dateFrom={dateFrom}
          dateTo={dateTo}
          locale={locale}
        />
      </Suspense>
      <Suspense key={`breakdown-${rangeKey}`} fallback={breakdownFallback}>
        <DashboardBreakdown
          analyticsApi={analyticsApi}
          dateFrom={dateFrom}
          dateTo={dateTo}
          locale={locale}
        />
      </Suspense>
      <Suspense key={`daily-spending-${rangeKey}`} fallback={dailySpendingFallback}>
        <DashboardDailySpending
          analyticsApi={analyticsApi}
          dateFrom={dateFrom}
          dateTo={dateTo}
          locale={locale}
        />
      </Suspense>
      <Suspense key={`trend-${getTrendRange(dateTo).dateTo}`} fallback={trendFallback}>
        <DashboardTrend analyticsApi={analyticsApi} dateTo={dateTo} locale={locale} />
      </Suspense>
      <Suspense key={`recent-${rangeKey}-${type ?? 'all'}`} fallback={recentTransactionsFallback}>
        <DashboardRecentTransactions
          transactionsApi={transactionsApi}
          dateFrom={dateFrom}
          dateTo={dateTo}
          type={type}
          locale={locale}
        />
      </Suspense>
    </section>
  );
};
