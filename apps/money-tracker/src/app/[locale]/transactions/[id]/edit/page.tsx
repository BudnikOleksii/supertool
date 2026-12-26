import type { FC } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { preparePageMetadata } from '@supertool/app-shell/src/document/prepare-page-metadata';
import { loadTransactionEditPage } from '@supertool/app-shell/src/page-loaders/load-transaction-edit-page';
import { updateTransaction } from '@supertool/app-shell/src/server-actions/transaction-form';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { TransactionEditScreen } from '@supertool/surfaces/src/transactions/ui/TransactionEditScreen';

interface Props {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export const generateMetadata = preparePageMetadata(
  `${I18N_NAMESPACE.transactionsSurface}.edit.title`,
);

const EditTransactionPage: FC<Props> = async (props) => {
  const [{ locale, id }, searchParams] = await Promise.all([props.params, props.searchParams]);

  setRequestLocale(locale);

  const { categoryListResult, transactionResult, defaultCurrency, view, listQuery } =
    await loadTransactionEditPage({ locale, id, searchParams });

  return (
    <TransactionEditScreen
      categoryListResult={categoryListResult}
      transactionResult={transactionResult}
      defaultCurrency={defaultCurrency}
      view={view}
      listQuery={listQuery}
      updateTransactionAction={updateTransaction}
    />
  );
};

export default EditTransactionPage;
