import type { FC } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { preparePageMetadata } from '@supertool/app-shell/src/document/prepare-page-metadata';
import { loadRecurringTransactionEditPage } from '@supertool/app-shell/src/page-loaders/load-recurring-transaction-edit-page';
import { updateRecurringTransaction } from '@supertool/app-shell/src/server-actions/recurring-transaction-form';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { RecurringTransactionEditScreen } from '@supertool/surfaces/src/recurring-transactions/ui/RecurringTransactionEditScreen';

interface Props {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export const generateMetadata = preparePageMetadata(
  `${I18N_NAMESPACE.recurringTransactionsSurface}.edit.title`,
);

const EditRecurringTransactionPage: FC<Props> = async (props) => {
  const [{ locale, id }, searchParams] = await Promise.all([props.params, props.searchParams]);

  setRequestLocale(locale);

  const { categoryListResult, recurringTransactionResult, status, listQuery } =
    await loadRecurringTransactionEditPage({ locale, id, searchParams });

  return (
    <RecurringTransactionEditScreen
      categoryListResult={categoryListResult}
      recurringTransactionResult={recurringTransactionResult}
      status={status}
      listQuery={listQuery}
      updateRecurringTransactionAction={updateRecurringTransaction}
    />
  );
};

export default EditRecurringTransactionPage;
