'use client';

import type { RefObject } from 'react';

import { useState, useTransition } from 'react';

import type { TransactionExportFormat } from '@supertool/config/src/api-limits/transaction-export';
import { useFocusAfterPending } from '@supertool/lib/src/focus-after-pending/use-focus-after-pending';
import { requestAction } from '@supertool/lib/src/i18n-navigation/request-action';

import type { ExportTransactionsAction } from '../../api/create-export-transactions-action';
import type { ExportFilterQuery } from '../../model/export-filter-query';
import type { ExportErrorCode } from '../../model/export-result';

import { downloadBlob } from './download-blob';

interface UseExportMenuParams {
  exportAction: ExportTransactionsAction;
  filters: ExportFilterQuery;
}

interface UseExportMenuResult {
  buttonRef: RefObject<HTMLButtonElement | null>;
  isPending: boolean;
  isTruncated: boolean;
  errorCode: ExportErrorCode | null;
  runExport: (format: TransactionExportFormat) => void;
}

export const useExportMenu = ({
  exportAction,
  filters,
}: UseExportMenuParams): UseExportMenuResult => {
  const [isPending, startTransition] = useTransition();
  const buttonRef = useFocusAfterPending(isPending);
  const [isTruncated, setIsTruncated] = useState(false);
  const [errorCode, setErrorCode] = useState<ExportErrorCode | null>(null);

  const runExport = (format: TransactionExportFormat): void => {
    setIsTruncated(false);
    setErrorCode(null);

    startTransition(async () => {
      const result = await requestAction(async () => exportAction({ ...filters, format }));

      if (result.status === 'error') {
        setErrorCode(result.code);

        return;
      }

      downloadBlob({
        content: result.content,
        fileName: result.fileName,
        mimeType: result.mimeType,
      });
      setIsTruncated(result.isTruncated);
    });
  };

  return { buttonRef, isPending, isTruncated, errorCode, runExport };
};
