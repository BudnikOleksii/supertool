import type { FC } from 'react';

import { getTranslations } from 'next-intl/server';
import dynamic from 'next/dynamic';

import { NO_CURRENCY } from '@supertool/config/src/api-limits/currency';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { DailySpendingDayDto } from '@supertool/core/src/api-contract/types.gen';
import type { AnalyticsApi } from '@supertool/core/src/ports/backend-api';
import { Card, CardContent } from '@supertool/ui/src/card/Card';
import { Typography } from '@supertool/ui/src/typography/Typography';

import { fetchDailySpending } from '../api/fetch-daily-spending';
import { checkIsZeroAmount } from '../model/amount';
import styles from './DashboardDailySpending.module.scss';

const DashboardDailySpendingContent = dynamic(
  () =>
    import('./dashboard-daily-spending/DashboardDailySpendingContent').then(
      (mod) => mod.DashboardDailySpendingContent,
    ),
  { loading: () => null },
);

interface Props {
  analyticsApi: AnalyticsApi;
  dateFrom: string;
  dateTo: string;
  locale: string;
}

const MONTH_INDEX_OFFSET = 1;

const formatDayLabel = (date: string, locale: string): string => {
  const [yearPart, monthPart, dayPart] = date.split('-');
  const parsedDate = new Date(
    Number(yearPart),
    Number(monthPart) - MONTH_INDEX_OFFSET,
    Number(dayPart),
  );

  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(parsedDate);
};

const checkIsEmptyDailySpending = (days: DailySpendingDayDto[]): boolean =>
  days.every((day) => checkIsZeroAmount(day.total));

export const DashboardDailySpending: FC<Props> = async ({
  analyticsApi,
  dateFrom,
  dateTo,
  locale,
}) => {
  const translate = await getTranslations(`${I18N_NAMESPACE.analytics}.dailySpending`);

  const result = await fetchDailySpending(analyticsApi, { dateFrom, dateTo }, locale);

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

  const { days, currency } = result.dailySpending;

  if (currency === NO_CURRENCY || checkIsEmptyDailySpending(days)) {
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

  const chartData = days.map((day) => ({
    label: formatDayLabel(day.date, locale),
    value: Number(day.total),
    amount: day.total,
  }));

  return (
    <Card>
      <CardContent className={styles.content}>
        <Typography variant="title-s" tag="h2">
          {translate('title')}
        </Typography>
        <div className={styles.chart}>
          <DashboardDailySpendingContent
            chartData={chartData}
            expenseName={translate('expense')}
            currency={currency}
            locale={locale}
          />
        </div>
      </CardContent>
    </Card>
  );
};
