import type { FC } from 'react';

import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Suspense } from 'react';

import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { normalizeSearchParam } from '@supertool/core/src/primitives/search-params/normalize-search-param';
import { resolveDefaultPeriod } from '@supertool/entities/src/period/api/resolve-default-period';
import {
  getMaxPeriod,
  getMonthDateRange,
  parsePeriod,
} from '@supertool/entities/src/period/model/period';
import { PERIOD_SEARCH_PARAM } from '@supertool/entities/src/period/model/search-params';
import { MonthNavigator } from '@supertool/features/src/period-select/ui/MonthNavigator';
import { ByCategoryAccordion } from '@supertool/features/src/transactions-by-category/ui/ByCategoryAccordion';
import { ByCategorySkeleton } from '@supertool/features/src/transactions-by-category/ui/ByCategorySkeleton';
import { Typography } from '@supertool/ui/src/typography/Typography';

import { resolveOnboardedProfile } from '../../../../utils/resolve-onboarded-profile';
import styles from './page.module.scss';

interface Props {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const accordionFallback = <ByCategorySkeleton />;

const TransactionsByCategoryPage: FC<Props> = async (props) => {
  const [{ locale }, searchParams] = await Promise.all([props.params, props.searchParams]);

  setRequestLocale(locale);

  await resolveOnboardedProfile(locale);

  const translate = await getTranslations(I18N_NAMESPACE.transactionsByCategoryPage);
  const { backendApi } = await getServerPorts();
  const period = await resolveDefaultPeriod(
    backendApi.transactions,
    normalizeSearchParam(searchParams[PERIOD_SEARCH_PARAM]),
    locale,
  );
  const { dateFrom, dateTo } = getMonthDateRange(parsePeriod(period));

  return (
    <section className={styles.container}>
      <header className={styles.header}>
        <Typography variant="title-l">{translate('title')}</Typography>
        <MonthNavigator period={period} maxPeriod={getMaxPeriod()} />
      </header>
      <Suspense key={period} fallback={accordionFallback}>
        <ByCategoryAccordion
          analyticsApi={backendApi.analytics}
          dateFrom={dateFrom}
          dateTo={dateTo}
          period={period}
          locale={locale}
        />
      </Suspense>
    </section>
  );
};

export default TransactionsByCategoryPage;
