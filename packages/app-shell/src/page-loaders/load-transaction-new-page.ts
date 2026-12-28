import 'server-only';
import { COPY_FROM_SEARCH_PARAM } from '@supertool/config/src/routes/routes';
import type { FetchCategoryListResult } from '@supertool/entities/src/category/api/fetch-category-list';
import { fetchCategoryList } from '@supertool/entities/src/category/api/fetch-category-list';
import type { TransactionViewParams } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';
import { parseTransactionViewParams } from '@supertool/entities/src/transaction/model/parse-transaction-view-params';
import type { FetchTransactionResult } from '@supertool/features/src/transaction-form/api/fetch-transaction';
import { fetchTransaction } from '@supertool/features/src/transaction-form/api/fetch-transaction';
import { parseListQuery } from '@supertool/features/src/transaction-form/model/parse-list-query';

import type { PageSearchParams } from './page-search-params';

import { getServerPorts } from '../composition/get-server-ports';
import { requireOnboardedProfile } from '../guards/require-onboarded-profile';

interface LoadTransactionNewPageParams {
  locale: string;
  searchParams: PageSearchParams;
}

export interface TransactionNewPageData {
  categoryListResult: FetchCategoryListResult;
  copyFromResult: FetchTransactionResult | null;
  defaultCurrency: string | null;
  view: TransactionViewParams;
  listQuery: Record<string, string>;
}

export const loadTransactionNewPage = async ({
  locale,
  searchParams,
}: LoadTransactionNewPageParams): Promise<TransactionNewPageData> => {
  const { backendApi } = await getServerPorts();
  const profile = await requireOnboardedProfile({ backendApi, locale });

  const copyFromValue = searchParams[COPY_FROM_SEARCH_PARAM];
  const copyFromId =
    typeof copyFromValue === 'string' && copyFromValue.trim() !== '' ? copyFromValue : null;
  const [categoryListResult, copyFromResult] = await Promise.all([
    fetchCategoryList(backendApi.categories, locale),
    copyFromId === null
      ? Promise.resolve(null)
      : fetchTransaction(backendApi.transactions, copyFromId, locale),
  ]);

  return {
    categoryListResult,
    copyFromResult,
    defaultCurrency: profile.defaultCurrency ?? null,
    view: parseTransactionViewParams(searchParams),
    listQuery: parseListQuery(searchParams),
  };
};
