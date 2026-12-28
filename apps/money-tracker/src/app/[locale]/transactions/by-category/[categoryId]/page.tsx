import type { FC } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { preparePageMetadata } from '@supertool/app-shell/src/document/prepare-page-metadata';
import { loadCategoryTransactionsPage } from '@supertool/app-shell/src/page-loaders/load-category-transactions-page';
import { bulkDeleteTransactions } from '@supertool/app-shell/src/server-actions/bulk-delete';
import { exportTransactions } from '@supertool/app-shell/src/server-actions/transactions-export';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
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

  const { transactionsApi, categoryListResult, period, page } = await loadCategoryTransactionsPage({
    locale,
    searchParams,
  });

  return (
    <CategoryTransactionsScreen
      transactionsApi={transactionsApi}
      categoryListResult={categoryListResult}
      categoryId={categoryId}
      period={period}
      page={page}
      locale={locale}
      bulkDeleteTransactionsAction={bulkDeleteTransactions}
      exportTransactionsAction={exportTransactions}
    />
  );
};

export default TransactionsByCategoryDetailPage;
