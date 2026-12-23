import type { FC } from 'react';

import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Suspense } from 'react';

import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { getMaxSelectableDate } from '@supertool/entities/src/period/model/period';
import { resolveDashboardSearchParams } from '@supertool/features/src/analytics/api/resolve-dashboard-search-params';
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
import { Typography } from '@supertool/ui/src/typography/Typography';

import { resolveOnboardedProfile } from '../../../utils/resolve-onboarded-profile';
import styles from './page.module.scss';

interface Props {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const summaryFallback = <DashboardSummarySkeleton />;
const topCategoriesFallback = <DashboardTopCategoriesSkeleton />;
const breakdownFallback = <DashboardBreakdownSkeleton />;
const dailySpendingFallback = <DashboardDailySpendingSkeleton />;
const trendFallback = <DashboardTrendSkeleton />;
const recentTransactionsFallback = <DashboardRecentTransactionsSkeleton />;

const DashboardPage: FC<Props> = async (props) => {
  const [{ locale }, searchParams] = await Promise.all([props.params, props.searchParams]);

  setRequestLocale(locale);

  await resolveOnboardedProfile(locale);

  const translate = await getTranslations(I18N_NAMESPACE.dashboardPage);
  const { backendApi } = await getServerPorts();
  const { dateFrom, dateTo, type } = await resolveDashboardSearchParams(
    backendApi.transactions,
    searchParams,
    locale,
  );

  const rangeKey = `${dateFrom}-${dateTo}`;

  return (
    <section className={styles.container}>
      <header className={styles.header}>
        <Typography variant="title-l">{translate('title')}</Typography>
      </header>
      <DashboardFilters
        dateFrom={dateFrom}
        dateTo={dateTo}
        maxDate={getMaxSelectableDate()}
        type={type}
      />
      <Suspense key={`summary-${rangeKey}`} fallback={summaryFallback}>
        <DashboardSummary
          analyticsApi={backendApi.analytics}
          dateFrom={dateFrom}
          dateTo={dateTo}
          locale={locale}
        />
      </Suspense>
      <Suspense key={`top-categories-${rangeKey}`} fallback={topCategoriesFallback}>
        <DashboardTopCategories
          analyticsApi={backendApi.analytics}
          dateFrom={dateFrom}
          dateTo={dateTo}
          locale={locale}
        />
      </Suspense>
      <Suspense key={`breakdown-${rangeKey}`} fallback={breakdownFallback}>
        <DashboardBreakdown
          analyticsApi={backendApi.analytics}
          dateFrom={dateFrom}
          dateTo={dateTo}
          locale={locale}
        />
      </Suspense>
      <Suspense key={`daily-spending-${rangeKey}`} fallback={dailySpendingFallback}>
        <DashboardDailySpending
          analyticsApi={backendApi.analytics}
          dateFrom={dateFrom}
          dateTo={dateTo}
          locale={locale}
        />
      </Suspense>
      <Suspense key={`trend-${getTrendRange(dateTo).dateTo}`} fallback={trendFallback}>
        <DashboardTrend analyticsApi={backendApi.analytics} dateTo={dateTo} locale={locale} />
      </Suspense>
      <Suspense key={`recent-${rangeKey}-${type ?? 'all'}`} fallback={recentTransactionsFallback}>
        <DashboardRecentTransactions
          transactionsApi={backendApi.transactions}
          dateFrom={dateFrom}
          dateTo={dateTo}
          type={type}
          locale={locale}
        />
      </Suspense>
    </section>
  );
};

export default DashboardPage;
