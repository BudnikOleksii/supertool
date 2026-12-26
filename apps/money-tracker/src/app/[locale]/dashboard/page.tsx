import type { FC } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { preparePageMetadata } from '@supertool/app-shell/src/document/prepare-page-metadata';
import { loadDashboardPage } from '@supertool/app-shell/src/page-loaders/load-dashboard-page';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { DashboardScreen } from '@supertool/surfaces/src/dashboard/ui/DashboardScreen';

interface Props {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export const generateMetadata = preparePageMetadata(`${I18N_NAMESPACE.dashboardSurface}.title`);

const DashboardPage: FC<Props> = async (props) => {
  const [{ locale }, searchParams] = await Promise.all([props.params, props.searchParams]);

  setRequestLocale(locale);

  const { analyticsApi, transactionsApi, dateFrom, dateTo, type } = await loadDashboardPage({
    locale,
    searchParams,
  });

  return (
    <DashboardScreen
      analyticsApi={analyticsApi}
      transactionsApi={transactionsApi}
      dateFrom={dateFrom}
      dateTo={dateTo}
      type={type}
      locale={locale}
    />
  );
};

export default DashboardPage;
