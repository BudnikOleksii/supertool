import type { FC } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { preparePageMetadata } from '@supertool/app-shell/src/document/prepare-page-metadata';
import { loadTransactionsPage } from '@supertool/app-shell/src/page-loaders/load-transactions-page';
import { bulkDeleteTransactions } from '@supertool/app-shell/src/server-actions/bulk-delete';
import { deleteTransaction } from '@supertool/app-shell/src/server-actions/transaction-delete';
import { exportTransactions } from '@supertool/app-shell/src/server-actions/transactions-export';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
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

  const { transactionsApi, categoryListResult, params } = await loadTransactionsPage({
    locale,
    searchParams,
  });

  return (
    <TransactionsScreen
      transactionsApi={transactionsApi}
      categoryListResult={categoryListResult}
      params={params}
      locale={locale}
      bulkDeleteTransactionsAction={bulkDeleteTransactions}
      deleteTransactionAction={deleteTransaction}
      exportTransactionsAction={exportTransactions}
    />
  );
};

export default TransactionsPage;
