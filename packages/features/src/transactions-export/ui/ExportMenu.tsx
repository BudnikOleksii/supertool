'use client';

import type { FC } from 'react';

import { Download, Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';

import {
  MAX_EXPORT_ROWS,
  TRANSACTION_EXPORT_FORMAT_LIST,
} from '@supertool/config/src/api-limits/transaction-export';
import type { TransactionExportFormat } from '@supertool/config/src/api-limits/transaction-export';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ActionErrorMessage } from '@supertool/entities/src/session/ui/ActionErrorMessage';
import { Alert, AlertDescription } from '@supertool/ui/src/alert/Alert';
import { Button } from '@supertool/ui/src/button/Button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@supertool/ui/src/dropdown-menu/DropdownMenu';
import { Typography } from '@supertool/ui/src/typography/Typography';

import type { ExportTransactionsAction } from '../api/create-export-transactions-action';
import type { ExportFilterQuery } from '../model/export-filter-query';

import { useExportMenu } from './export-menu/use-export-menu';
import styles from './ExportMenu.module.scss';

const ICON_SIZE = 16;

interface Props {
  exportAction: ExportTransactionsAction;
  filters: ExportFilterQuery;
}

export const ExportMenu: FC<Props> = ({ exportAction, filters }) => {
  const translate = useTranslations(I18N_NAMESPACE.transactionsExport);
  const translateError = useTranslations(`${I18N_NAMESPACE.transactionsExport}.errors`);
  const { buttonRef, isPending, isTruncated, errorCode, runExport } = useExportMenu({
    exportAction,
    filters,
  });

  const handleSelect = (format: TransactionExportFormat) => () => {
    runExport(format);
  };

  return (
    <div className={styles.container}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button ref={buttonRef} variant="outline" disabled={isPending}>
            {isPending ? (
              <Loader2 size={ICON_SIZE} className={styles.spinner} aria-hidden />
            ) : (
              <Download size={ICON_SIZE} aria-hidden />
            )}
            {isPending ? translate('loading') : translate('trigger')}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {TRANSACTION_EXPORT_FORMAT_LIST.map((format) => (
            <DropdownMenuItem key={format} onSelect={handleSelect(format)}>
              <Typography variant="body-m">{translate(format)}</Typography>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      {isTruncated && (
        <Alert className={styles.message}>
          <AlertDescription>{translate('truncated', { limit: MAX_EXPORT_ROWS })}</AlertDescription>
        </Alert>
      )}
      {errorCode !== null && (
        <Alert variant="destructive" className={styles.message}>
          <AlertDescription>
            <ActionErrorMessage code={errorCode} translateError={translateError} />
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
};
