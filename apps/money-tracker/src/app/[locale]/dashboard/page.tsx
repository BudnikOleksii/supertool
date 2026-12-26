import type { FC } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
import { requireOnboardedProfile } from '@supertool/app-shell/src/guards/require-onboarded-profile';
import { resolveDashboardSearchParams } from '@supertool/features/src/analytics/api/resolve-dashboard-search-params';
import { DashboardScreen } from '@supertool/surfaces/src/dashboard/ui/DashboardScreen';

interface Props {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const DashboardPage: FC<Props> = async (props) => {
  const [{ locale }, searchParams] = await Promise.all([props.params, props.searchParams]);

  setRequestLocale(locale);

  const { backendApi } = await getServerPorts();
  await requireOnboardedProfile({ backendApi, locale });

  const { dateFrom, dateTo, type } = await resolveDashboardSearchParams(
    backendApi.transactions,
    searchParams,
    locale,
  );

  return (
    <DashboardScreen
      analyticsApi={backendApi.analytics}
      transactionsApi={backendApi.transactions}
      dateFrom={dateFrom}
      dateTo={dateTo}
      type={type}
      locale={locale}
    />
  );
};

export default DashboardPage;
