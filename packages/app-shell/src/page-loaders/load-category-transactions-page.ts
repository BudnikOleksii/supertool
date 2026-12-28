import 'server-only';
import type { TransactionsApi } from '@supertool/core/src/ports/backend-api';
import { normalizeSearchParam } from '@supertool/core/src/primitives/search-params/normalize-search-param';
import type { FetchCategoryListResult } from '@supertool/entities/src/category/api/fetch-category-list';
import { fetchCategoryList } from '@supertool/entities/src/category/api/fetch-category-list';
import { resolveDefaultPeriod } from '@supertool/entities/src/period/api/resolve-default-period';
import { PERIOD_SEARCH_PARAM } from '@supertool/entities/src/period/model/search-params';
import { parsePageParam } from '@supertool/entities/src/transaction/model/parse-page-param';
import { PAGE_SEARCH_PARAM } from '@supertool/entities/src/transaction/model/search-params';

import type { PageSearchParams } from './page-search-params';

import { getServerPorts } from '../composition/get-server-ports';
import { requireOnboardedProfile } from '../guards/require-onboarded-profile';

interface LoadCategoryTransactionsPageParams {
  locale: string;
  searchParams: PageSearchParams;
}

export interface CategoryTransactionsPageData {
  transactionsApi: TransactionsApi;
  categoryListResult: FetchCategoryListResult;
  period: string;
  page: number;
}

export const loadCategoryTransactionsPage = async ({
  locale,
  searchParams,
}: LoadCategoryTransactionsPageParams): Promise<CategoryTransactionsPageData> => {
  const { backendApi } = await getServerPorts();
  await requireOnboardedProfile({ backendApi, locale });

  const period = await resolveDefaultPeriod(
    backendApi.transactions,
    normalizeSearchParam(searchParams[PERIOD_SEARCH_PARAM]),
    locale,
  );
  const categoryListResult = await fetchCategoryList(backendApi.categories, locale);

  return {
    transactionsApi: backendApi.transactions,
    categoryListResult,
    period,
    page: parsePageParam(normalizeSearchParam(searchParams[PAGE_SEARCH_PARAM])),
  };
};
