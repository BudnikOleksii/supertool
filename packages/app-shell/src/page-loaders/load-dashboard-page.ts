import 'server-only';
import type { AnalyticsApi, TransactionsApi } from '@supertool/core/src/ports/backend-api';
import type { DashboardSearchParams } from '@supertool/features/src/analytics/api/resolve-dashboard-search-params';
import { resolveDashboardSearchParams } from '@supertool/features/src/analytics/api/resolve-dashboard-search-params';

import type { PageSearchParams } from './page-search-params';

import { getServerPorts } from '../composition/get-server-ports';
import { requireOnboardedProfile } from '../guards/require-onboarded-profile';

interface LoadDashboardPageParams {
  locale: string;
  searchParams: PageSearchParams;
}

export interface DashboardPageData extends DashboardSearchParams {
  analyticsApi: AnalyticsApi;
  transactionsApi: TransactionsApi;
}

export const loadDashboardPage = async ({
  locale,
  searchParams,
}: LoadDashboardPageParams): Promise<DashboardPageData> => {
  const { backendApi } = await getServerPorts();
  await requireOnboardedProfile({ backendApi, locale });

  const { dateFrom, dateTo, type } = await resolveDashboardSearchParams(
    backendApi.transactions,
    searchParams,
    locale,
  );

  return {
    analyticsApi: backendApi.analytics,
    transactionsApi: backendApi.transactions,
    dateFrom,
    dateTo,
    type,
  };
};
