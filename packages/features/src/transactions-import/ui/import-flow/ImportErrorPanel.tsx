'use client';

import type { FC } from 'react';

import { useLocale, useTranslations } from 'next-intl';
import { useId } from 'react';

import {
  TRANSACTION_IMPORT_MAX_FILE_SIZE_BYTES,
  TRANSACTION_IMPORT_MAX_ROWS,
} from '@supertool/config/src/api-limits/transaction-import';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { ActionErrorMessage } from '@supertool/entities/src/session/ui/ActionErrorMessage';
import { Alert, AlertDescription } from '@supertool/ui/src/alert/Alert';
import { Typography } from '@supertool/ui/src/typography/Typography';

import type { ImportActionError } from '../../model/import-result';

import { formatFileSize } from './format-file-size';
import styles from './ImportErrorPanel.module.scss';

const EMPTY_LIST_LENGTH = 0;
const INVALID_ROWS_KEY = 'invalidRows';
const COLUMN_SEPARATOR = ', ';
const SCROLL_REGION_TAB_INDEX = 0;

interface Props {
  error: ImportActionError;
}

export const ImportErrorPanel: FC<Props> = ({ error }) => {
  const translate = useTranslations(I18N_NAMESPACE.transactionsImport);
  const translateError = useTranslations(`${I18N_NAMESPACE.transactionsImport}.errors`);
  const translateRowError = useTranslations(`${I18N_NAMESPACE.transactionsImport}.rowErrors`);
  const locale = useLocale();
  const rowErrorsTitleId = useId();
  const { code, missingColumnList = [], rowErrorList = [] } = error;
  const { rowErrorCount = rowErrorList.length } = error;
  const hasRowErrors = rowErrorList.length > EMPTY_LIST_LENGTH;

  return (
    <div className={styles.panel}>
      <Alert variant="destructive">
        <AlertDescription>
          <ActionErrorMessage
            code={code === ErrorCode.ValidationError && hasRowErrors ? INVALID_ROWS_KEY : code}
            translateError={translateError}
            values={{
              maxSize: formatFileSize(TRANSACTION_IMPORT_MAX_FILE_SIZE_BYTES, locale),
              maxRows: TRANSACTION_IMPORT_MAX_ROWS,
              missingColumns: missingColumnList.join(COLUMN_SEPARATOR),
            }}
          />
        </AlertDescription>
      </Alert>
      {hasRowErrors && (
        <div className={styles.rowErrors}>
          <Typography id={rowErrorsTitleId} variant="body-m" fontWeight="medium">
            {translate('rowErrorsTitle')}
          </Typography>
          {rowErrorCount > rowErrorList.length && (
            <Typography variant="body-s">
              {translate('rowErrorsShown', {
                shownCount: rowErrorList.length,
                totalCount: rowErrorCount,
              })}
            </Typography>
          )}
          <section
            aria-labelledby={rowErrorsTitleId}
            className={styles.rowErrorRegion}
            tabIndex={SCROLL_REGION_TAB_INDEX}
          >
            <ul className={styles.rowErrorList}>
              {rowErrorList.map((rowError) => (
                <li key={rowError.message}>
                  <Typography variant="body-s">
                    {rowError.reason === undefined
                      ? rowError.message
                      : translateRowError(rowError.reason, { rowNumber: rowError.rowNumber })}
                  </Typography>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
};
