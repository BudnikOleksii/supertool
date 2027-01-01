import type { FC } from 'react';

import { useTranslations } from 'next-intl';
import { Suspense } from 'react';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { AnalyticsApi } from '@supertool/core/src/ports/backend-api';
import {
  getMaxPeriod,
  getMonthDateRange,
  parsePeriod,
} from '@supertool/entities/src/period/model/period';
import { MonthNavigator } from '@supertool/features/src/period-select/ui/MonthNavigator';
import { ByCategoryAccordion } from '@supertool/features/src/transactions-by-category/ui/ByCategoryAccordion';
import { ByCategorySkeleton } from '@supertool/features/src/transactions-by-category/ui/ByCategorySkeleton';
import { LatestQueryProvider } from '@supertool/lib/src/i18n-navigation/LatestQueryProvider';
import { Typography } from '@supertool/ui/src/typography/Typography';

import styles from './TransactionsByCategoryScreen.module.scss';

interface Props {
  analyticsApi: AnalyticsApi;
  period: string;
  locale: string;
}

const accordionFallback = <ByCategorySkeleton />;

export const TransactionsByCategoryScreen: FC<Props> = ({ analyticsApi, period, locale }) => {
  const translate = useTranslations(`${I18N_NAMESPACE.transactionsSurface}.byCategory`);
  const { dateFrom, dateTo } = getMonthDateRange(parsePeriod(period));

  return (
    <LatestQueryProvider>
      <section className={styles.container}>
        <header className={styles.header}>
          <Typography variant="title-l" tag="h1">
            {translate('title')}
          </Typography>
          <MonthNavigator period={period} maxPeriod={getMaxPeriod()} />
        </header>
        <Suspense key={period} fallback={accordionFallback}>
          <ByCategoryAccordion
            analyticsApi={analyticsApi}
            dateFrom={dateFrom}
            dateTo={dateTo}
            period={period}
            locale={locale}
          />
        </Suspense>
      </section>
    </LatestQueryProvider>
  );
};
