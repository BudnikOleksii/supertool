import type { FC } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { preparePageMetadata } from '@supertool/app-shell/src/document/prepare-page-metadata';
import { loadRecurringTransactionNewPage } from '@supertool/app-shell/src/page-loaders/load-recurring-transaction-new-page';
import { createRecurringTransaction } from '@supertool/app-shell/src/server-actions/recurring-transaction-form';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { RecurringTransactionNewScreen } from '@supertool/surfaces/src/recurring-transactions/ui/RecurringTransactionNewScreen';

interface Props {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export const generateMetadata = preparePageMetadata(
  `${I18N_NAMESPACE.recurringTransactionsSurface}.new.title`,
);

const NewRecurringTransactionPage: FC<Props> = async (props) => {
  const [{ locale }, searchParams] = await Promise.all([props.params, props.searchParams]);

  setRequestLocale(locale);

  const { categoryListResult, defaultCurrency, listQuery } = await loadRecurringTransactionNewPage({
    locale,
    searchParams,
  });

  return (
    <RecurringTransactionNewScreen
      categoryListResult={categoryListResult}
      defaultCurrency={defaultCurrency}
      listQuery={listQuery}
      createRecurringTransactionAction={createRecurringTransaction}
    />
  );
};

export default NewRecurringTransactionPage;
