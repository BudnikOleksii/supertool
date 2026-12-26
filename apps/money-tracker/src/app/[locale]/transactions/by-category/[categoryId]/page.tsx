import type { FC } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
import { preparePageMetadata } from '@supertool/app-shell/src/document/prepare-page-metadata';
import { requireOnboardedProfile } from '@supertool/app-shell/src/guards/require-onboarded-profile';
import { bulkDeleteTransactions } from '@supertool/app-shell/src/server-actions/bulk-delete';
import { exportTransactions } from '@supertool/app-shell/src/server-actions/transactions-export';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { normalizeSearchParam } from '@supertool/core/src/primitives/search-params/normalize-search-param';
import { fetchCategoryList } from '@supertool/entities/src/category/api/fetch-category-list';
import { resolveDefaultPeriod } from '@supertool/entities/src/period/api/resolve-default-period';
import { PERIOD_SEARCH_PARAM } from '@supertool/entities/src/period/model/search-params';
import { parsePageParam } from '@supertool/entities/src/transaction/model/parse-page-param';
import { PAGE_SEARCH_PARAM } from '@supertool/entities/src/transaction/model/search-params';
import { CategoryTransactionsScreen } from '@supertool/surfaces/src/transactions/ui/CategoryTransactionsScreen';

interface Props {
  params: Promise<{ locale: string; categoryId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export const generateMetadata = preparePageMetadata(
  `${I18N_NAMESPACE.transactionsSurface}.category.pageTitle`,
);

const TransactionsByCategoryDetailPage: FC<Props> = async (props) => {
  const [{ locale, categoryId }, searchParams] = await Promise.all([
    props.params,
    props.searchParams,
  ]);

  setRequestLocale(locale);

  const { backendApi } = await getServerPorts();
  await requireOnboardedProfile({ backendApi, locale });

  const period = await resolveDefaultPeriod(
    backendApi.transactions,
    normalizeSearchParam(searchParams[PERIOD_SEARCH_PARAM]),
    locale,
  );
  const categoryListResult = await fetchCategoryList(backendApi.categories, locale);

  return (
    <CategoryTransactionsScreen
      transactionsApi={backendApi.transactions}
      categoryListResult={categoryListResult}
      categoryId={categoryId}
      period={period}
      page={parsePageParam(normalizeSearchParam(searchParams[PAGE_SEARCH_PARAM]))}
      locale={locale}
      bulkDeleteTransactionsAction={bulkDeleteTransactions}
      exportTransactionsAction={exportTransactions}
    />
  );
};

export default TransactionsByCategoryDetailPage;
