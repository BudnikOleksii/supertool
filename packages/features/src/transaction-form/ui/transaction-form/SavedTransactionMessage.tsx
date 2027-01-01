import type { FC } from 'react';

import { useLocale, useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { formatTransactionDate } from '@supertool/entities/src/transaction/lib/format-transaction-date';
import { Alert, AlertDescription } from '@supertool/ui/src/alert/Alert';

import type { SavedTransaction } from '../../model/transaction-form-state';

import styles from './SavedTransactionMessage.module.scss';

interface Props {
  transaction: SavedTransaction;
}

export const SavedTransactionMessage: FC<Props> = ({ transaction }) => {
  const translate = useTranslations(I18N_NAMESPACE.transactionForm);

  const locale = useLocale();

  return (
    <Alert role={undefined} className={styles.message}>
      <AlertDescription className={styles.text}>
        {translate('saved', {
          amount: transaction.amountText,
          category: transaction.categoryLabel,
          date: formatTransactionDate(transaction.date, locale),
        })}
      </AlertDescription>
    </Alert>
  );
};
