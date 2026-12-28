import 'server-only';
import type { FetchCategoryListResult } from '@supertool/entities/src/category/api/fetch-category-list';
import { fetchCategoryList } from '@supertool/entities/src/category/api/fetch-category-list';
import { buildRecurringListQuery } from '@supertool/features/src/recurring-transactions-list/model/build-recurring-list-query';
import { parseRecurringTransactionsSearchParams } from '@supertool/features/src/recurring-transactions-list/model/parse-recurring-transactions-search-params';

import type { PageSearchParams } from './page-search-params';

import { getServerPorts } from '../composition/get-server-ports';
import { requireOnboardedProfile } from '../guards/require-onboarded-profile';

interface LoadRecurringTransactionNewPageParams {
  locale: string;
  searchParams: PageSearchParams;
}

export interface RecurringTransactionNewPageData {
  categoryListResult: FetchCategoryListResult;
  defaultCurrency: string | null;
  listQuery: Record<string, string>;
}

export const loadRecurringTransactionNewPage = async ({
  locale,
  searchParams,
}: LoadRecurringTransactionNewPageParams): Promise<RecurringTransactionNewPageData> => {
  const { backendApi } = await getServerPorts();
  const profile = await requireOnboardedProfile({ backendApi, locale });

  return {
    categoryListResult: await fetchCategoryList(backendApi.categories, locale),
    defaultCurrency: profile.defaultCurrency ?? null,
    listQuery: buildRecurringListQuery(parseRecurringTransactionsSearchParams(searchParams)),
  };
};
