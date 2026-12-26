import 'server-only';
import { ROUTES } from '@supertool/config/src/routes/routes';
import type { FetchCategoryListResult } from '@supertool/entities/src/category/api/fetch-category-list';
import { fetchCategoryList } from '@supertool/entities/src/category/api/fetch-category-list';
import type { TransactionViewParams } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';
import { parseTransactionViewParams } from '@supertool/entities/src/transaction/model/parse-transaction-view-params';
import type { FetchTransactionResult } from '@supertool/features/src/transaction-form/api/fetch-transaction';
import { fetchTransaction } from '@supertool/features/src/transaction-form/api/fetch-transaction';
import { parseListQuery } from '@supertool/features/src/transaction-form/model/parse-list-query';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';

import type { PageSearchParams } from './page-search-params';

import { getServerPorts } from '../composition/get-server-ports';
import { requireOnboardedProfile } from '../guards/require-onboarded-profile';

interface LoadTransactionEditPageParams {
  locale: string;
  id: string;
  searchParams: PageSearchParams;
}

export interface TransactionEditPageData {
  categoryListResult: FetchCategoryListResult;
  transactionResult: Exclude<FetchTransactionResult, { status: 'notFound' }>;
  defaultCurrency: string | null;
  view: TransactionViewParams;
  listQuery: Record<string, string>;
}

export const loadTransactionEditPage = async ({
  locale,
  id,
  searchParams,
}: LoadTransactionEditPageParams): Promise<TransactionEditPageData> => {
  const { backendApi } = await getServerPorts();
  const profile = await requireOnboardedProfile({ backendApi, locale });

  const [categoryListResult, transactionResult] = await Promise.all([
    fetchCategoryList(backendApi.categories, locale),
    fetchTransaction(backendApi.transactions, id, locale),
  ]);
  const listQuery = parseListQuery(searchParams);

  if (transactionResult.status === 'notFound') {
    return redirect({ href: { pathname: ROUTES.transactions, query: listQuery }, locale });
  }

  return {
    categoryListResult,
    transactionResult,
    defaultCurrency: profile.defaultCurrency ?? null,
    view: parseTransactionViewParams(searchParams),
    listQuery,
  };
};
