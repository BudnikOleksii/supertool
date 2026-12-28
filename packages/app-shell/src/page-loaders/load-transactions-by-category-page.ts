import 'server-only';
import type { AnalyticsApi } from '@supertool/core/src/ports/backend-api';
import { normalizeSearchParam } from '@supertool/core/src/primitives/search-params/normalize-search-param';
import { resolveDefaultPeriod } from '@supertool/entities/src/period/api/resolve-default-period';
import { PERIOD_SEARCH_PARAM } from '@supertool/entities/src/period/model/search-params';

import type { PageSearchParams } from './page-search-params';

import { getServerPorts } from '../composition/get-server-ports';
import { requireOnboardedProfile } from '../guards/require-onboarded-profile';

interface LoadTransactionsByCategoryPageParams {
  locale: string;
  searchParams: PageSearchParams;
}

export interface TransactionsByCategoryPageData {
  analyticsApi: AnalyticsApi;
  period: string;
}

export const loadTransactionsByCategoryPage = async ({
  locale,
  searchParams,
}: LoadTransactionsByCategoryPageParams): Promise<TransactionsByCategoryPageData> => {
  const { backendApi } = await getServerPorts();
  await requireOnboardedProfile({ backendApi, locale });

  const period = await resolveDefaultPeriod(
    backendApi.transactions,
    normalizeSearchParam(searchParams[PERIOD_SEARCH_PARAM]),
    locale,
  );

  return { analyticsApi: backendApi.analytics, period };
};
