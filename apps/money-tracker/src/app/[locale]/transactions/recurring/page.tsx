import type { FC } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { preparePageMetadata } from '@supertool/app-shell/src/document/prepare-page-metadata';
import { loadRecurringTransactionsPage } from '@supertool/app-shell/src/page-loaders/load-recurring-transactions-page';
import { bulkDeleteRecurringTransactions } from '@supertool/app-shell/src/server-actions/bulk-delete';
import {
  deleteRecurringTransaction,
  pauseRecurringTransaction,
  resumeRecurringTransaction,
} from '@supertool/app-shell/src/server-actions/recurring-transaction-manage';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { RecurringTransactionsScreen } from '@supertool/surfaces/src/recurring-transactions/ui/RecurringTransactionsScreen';

interface Props {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export const generateMetadata = preparePageMetadata(
  `${I18N_NAMESPACE.recurringTransactionsSurface}.list.title`,
);

const RecurringTransactionsPage: FC<Props> = async (props) => {
  const [{ locale }, searchParams] = await Promise.all([props.params, props.searchParams]);

  setRequestLocale(locale);

  const { recurringTransactionsApi, params } = await loadRecurringTransactionsPage({
    locale,
    searchParams,
  });

  return (
    <RecurringTransactionsScreen
      recurringTransactionsApi={recurringTransactionsApi}
      params={params}
      locale={locale}
      pauseRecurringTransactionAction={pauseRecurringTransaction}
      resumeRecurringTransactionAction={resumeRecurringTransaction}
      deleteRecurringTransactionAction={deleteRecurringTransaction}
      bulkDeleteRecurringTransactionsAction={bulkDeleteRecurringTransactions}
    />
  );
};

export default RecurringTransactionsPage;
