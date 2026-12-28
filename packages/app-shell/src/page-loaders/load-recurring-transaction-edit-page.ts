import 'server-only';
import type { RecurringTransactionStatus } from '@supertool/core/src/api-contract/types.gen';
import type { FetchCategoryListResult } from '@supertool/entities/src/category/api/fetch-category-list';
import { fetchCategoryList } from '@supertool/entities/src/category/api/fetch-category-list';
import type { FetchRecurringTransactionResult } from '@supertool/features/src/recurring-transaction-form/api/fetch-recurring-transaction';
import { fetchRecurringTransaction } from '@supertool/features/src/recurring-transaction-form/api/fetch-recurring-transaction';
import { buildRecurringListQuery } from '@supertool/features/src/recurring-transactions-list/model/build-recurring-list-query';
import { parseRecurringTransactionsSearchParams } from '@supertool/features/src/recurring-transactions-list/model/parse-recurring-transactions-search-params';

import type { PageSearchParams } from './page-search-params';

import { getServerPorts } from '../composition/get-server-ports';
import { requireOnboardedProfile } from '../guards/require-onboarded-profile';

interface LoadRecurringTransactionEditPageParams {
  locale: string;
  id: string;
  searchParams: PageSearchParams;
}

export interface RecurringTransactionEditPageData {
  categoryListResult: FetchCategoryListResult;
  recurringTransactionResult: FetchRecurringTransactionResult;
  status: RecurringTransactionStatus | undefined;
  listQuery: Record<string, string>;
}

export const loadRecurringTransactionEditPage = async ({
  locale,
  id,
  searchParams,
}: LoadRecurringTransactionEditPageParams): Promise<RecurringTransactionEditPageData> => {
  const { backendApi } = await getServerPorts();
  await requireOnboardedProfile({ backendApi, locale });

  const listParams = parseRecurringTransactionsSearchParams(searchParams);
  const [categoryListResult, recurringTransactionResult] = await Promise.all([
    fetchCategoryList(backendApi.categories, locale),
    fetchRecurringTransaction(backendApi.recurringTransactions, id, locale),
  ]);

  return {
    categoryListResult,
    recurringTransactionResult,
    status: listParams.status,
    listQuery: buildRecurringListQuery(listParams),
  };
};
