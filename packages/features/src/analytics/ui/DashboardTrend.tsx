import type { FC } from 'react';

import { getTranslations } from 'next-intl/server';
import dynamic from 'next/dynamic';

import { NO_CURRENCY } from '@supertool/config/src/api-limits/currency';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { AnalyticsApi } from '@supertool/core/src/ports/backend-api';
import { Card, CardContent } from '@supertool/ui/src/card/Card';
import { Typography } from '@supertool/ui/src/typography/Typography';

import { fetchMonthlyTrend } from '../api/fetch-monthly-trend';
import { checkIsEmptyTrend, getTrendRange, prepareTrendChartData } from '../model/trend-chart';
import styles from './DashboardTrend.module.scss';

const DashboardTrendContent = dynamic(
  () => import('./dashboard-trend/DashboardTrendContent').then((mod) => mod.DashboardTrendContent),
  { loading: () => null },
);

interface Props {
  analyticsApi: AnalyticsApi;
  dateTo: string;
  locale: string;
}

export const DashboardTrend: FC<Props> = async ({ analyticsApi, dateTo, locale }) => {
  const translate = await getTranslations(`${I18N_NAMESPACE.analytics}.trend`);

  const result = await fetchMonthlyTrend(analyticsApi, getTrendRange(dateTo), locale);

  if (result.status === 'error') {
    return (
      <Card>
        <CardContent className={styles.message}>
          <Typography variant="title-s" tag="h2">
            {translate('error.title')}
          </Typography>
          <Typography variant="body-m">{translate('error.description')}</Typography>
        </CardContent>
      </Card>
    );
  }

  const { trend, currency } = result.trend;

  if (currency === NO_CURRENCY || checkIsEmptyTrend(trend)) {
    return (
      <Card>
        <CardContent className={styles.message}>
          <Typography variant="title-s" tag="h2">
            {translate('empty.title')}
          </Typography>
          <Typography variant="body-m">{translate('empty.description')}</Typography>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className={styles.content}>
        <Typography variant="title-s" tag="h2">
          {translate('title')}
        </Typography>
        <div className={styles.chart} data-testid="trend-chart">
          <DashboardTrendContent
            chartData={prepareTrendChartData(trend, locale)}
            incomeName={translate('income')}
            expenseName={translate('expense')}
            currency={currency}
            locale={locale}
          />
        </div>
      </CardContent>
    </Card>
  );
};
