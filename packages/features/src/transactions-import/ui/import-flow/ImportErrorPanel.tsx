'use client';

import type { FC } from 'react';

import { useLocale, useTranslations } from 'next-intl';

import { TRANSACTION_IMPORT_MAX_FILE_SIZE_BYTES } from '@supertool/config/src/api-limits/transaction-import';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ActionErrorMessage } from '@supertool/entities/src/session/ui/ActionErrorMessage';
import { Alert, AlertDescription } from '@supertool/ui/src/alert/Alert';
import { Typography } from '@supertool/ui/src/typography/Typography';

import type { ImportActionError } from '../../model/import-result';

import { formatFileSize } from './format-file-size';
import styles from './ImportErrorPanel.module.scss';

const EMPTY_LIST_LENGTH = 0;

interface Props {
  error: ImportActionError;
}

export const ImportErrorPanel: FC<Props> = ({ error }) => {
  const translate = useTranslations(I18N_NAMESPACE.transactionsImport);
  const translateError = useTranslations(`${I18N_NAMESPACE.transactionsImport}.errors`);
  const locale = useLocale();

  return (
    <div className={styles.panel}>
      <Alert variant="destructive">
        <AlertDescription>
          <ActionErrorMessage
            code={error.code}
            translateError={translateError}
            values={{ maxSize: formatFileSize(TRANSACTION_IMPORT_MAX_FILE_SIZE_BYTES, locale) }}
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
