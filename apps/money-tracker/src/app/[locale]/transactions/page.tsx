import type { FC } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
import { preparePageMetadata } from '@supertool/app-shell/src/document/prepare-page-metadata';
import { requireOnboardedProfile } from '@supertool/app-shell/src/guards/require-onboarded-profile';
import { bulkDeleteTransactions } from '@supertool/app-shell/src/server-actions/bulk-delete';
import { deleteTransaction } from '@supertool/app-shell/src/server-actions/transaction-delete';
import { exportTransactions } from '@supertool/app-shell/src/server-actions/transactions-export';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { normalizeSearchParam } from '@supertool/core/src/primitives/search-params/normalize-search-param';
import { fetchCategoryList } from '@supertool/entities/src/category/api/fetch-category-list';
import { resolveDefaultPeriod } from '@supertool/entities/src/period/api/resolve-default-period';
import { PERIOD_SEARCH_PARAM } from '@supertool/entities/src/period/model/search-params';
import { parseTransactionsSearchParams } from '@supertool/features/src/transactions-list/model/parse-transactions-search-params';
import { TransactionsScreen } from '@supertool/surfaces/src/transactions/ui/TransactionsScreen';

interface Props {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export const generateMetadata = preparePageMetadata(
  `${I18N_NAMESPACE.transactionsSurface}.list.title`,
);

const TransactionsPage: FC<Props> = async (props) => {
  const [{ locale }, searchParams] = await Promise.all([props.params, props.searchParams]);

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
    <TransactionsScreen
      transactionsApi={backendApi.transactions}
      categoryListResult={categoryListResult}
      params={parseTransactionsSearchParams(searchParams, period)}
      locale={locale}
      bulkDeleteTransactionsAction={bulkDeleteTransactions}
      deleteTransactionAction={deleteTransaction}
      exportTransactionsAction={exportTransactions}
    />
  );
};

export default TransactionsPage;
