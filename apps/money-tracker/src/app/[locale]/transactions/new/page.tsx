import type { FC } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { preparePageMetadata } from '@supertool/app-shell/src/document/prepare-page-metadata';
import { loadTransactionNewPage } from '@supertool/app-shell/src/page-loaders/load-transaction-new-page';
import {
  createTransaction,
  openSavedTransaction,
} from '@supertool/app-shell/src/server-actions/transaction-form';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { TransactionNewScreen } from '@supertool/surfaces/src/transactions/ui/TransactionNewScreen';

interface Props {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export const generateMetadata = preparePageMetadata(
  `${I18N_NAMESPACE.transactionsSurface}.new.title`,
);

const NewTransactionPage: FC<Props> = async (props) => {
  const [{ locale }, searchParams] = await Promise.all([props.params, props.searchParams]);

  setRequestLocale(locale);

  const { categoryListResult, copyFromResult, defaultCurrency, view, listQuery } =
    await loadTransactionNewPage({ locale, searchParams });

  return (
    <TransactionNewScreen
      categoryListResult={categoryListResult}
      copyFromResult={copyFromResult}
      defaultCurrency={defaultCurrency}
      view={view}
      listQuery={listQuery}
      createTransactionAction={createTransaction}
      openSavedTransactionAction={openSavedTransaction}
    />
  );
};

export default NewTransactionPage;
