'use client';

import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { TRANSACTION_IMPORT_MAX_FILE_SIZE_MEBIBYTES } from '@supertool/config/src/api-limits/transaction-import';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { Alert, AlertDescription } from '@supertool/ui/src/alert/Alert';
import { Typography } from '@supertool/ui/src/typography/Typography';
import { ActionErrorMessage } from '@supertool/widgets/src/action-error/ui/ActionErrorMessage';

import type { ImportActionError } from '../../../types/transaction-import';

import styles from './ImportErrorPanel.module.scss';

const EMPTY_LIST_LENGTH = 0;
const IMPORT_ERROR_VALUES = { maxSizeMegabytes: TRANSACTION_IMPORT_MAX_FILE_SIZE_MEBIBYTES };

interface Props {
  error: ImportActionError;
}

export const ImportErrorPanel: FC<Props> = ({ error }) => {
  const translate = useTranslations(I18N_NAMESPACE.transactionsImportPage);
  const translateError = useTranslations(`${I18N_NAMESPACE.transactionsImportPage}.errors`);

  return (
    <div className={styles.panel}>
      <Alert variant="destructive">
        <AlertDescription>
          <ActionErrorMessage
            code={error.code}
            translateError={translateError}
            values={IMPORT_ERROR_VALUES}
          />
        </AlertDescription>
      </Alert>
      {error.rowErrorList !== undefined && error.rowErrorList.length > EMPTY_LIST_LENGTH && (
        <div className={styles.rowErrors}>
          <Typography variant="body-m" fontWeight="medium">
            {translate('rowErrorsTitle')}
          </Typography>
          <ul className={styles.rowErrorList}>
            {error.rowErrorList.map((rowError) => (
              <li key={rowError}>
                <Typography variant="body-s">{rowError}</Typography>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
