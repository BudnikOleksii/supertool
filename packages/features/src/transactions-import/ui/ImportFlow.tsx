'use client';

import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { TransactionImportResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { Button } from '@supertool/ui/src/button/Button';

import type { ExecuteTransactionImportAction } from '../api/create-execute-transaction-import-action';
import type { PreviewTransactionImportAction } from '../api/create-preview-transaction-import-action';

import { ImportDropzone } from './import-flow/ImportDropzone';
import { ImportErrorPanel } from './import-flow/ImportErrorPanel';
import { ImportPreviewPanel } from './import-flow/ImportPreviewPanel';
import { OutdatedPreviewAlert } from './import-flow/OutdatedPreviewAlert';
import { useImportFlow } from './import-flow/use-import-flow';
import styles from './ImportFlow.module.scss';

interface Props {
  previewAction: PreviewTransactionImportAction;
  executeAction: ExecuteTransactionImportAction;
  variant?: 'page' | 'embedded';
  disabled?: boolean;
  onPendingChange?: (isPending: boolean) => void;
  onImported: (report: TransactionImportResponseDto) => void;
}

export const ImportFlow: FC<Props> = ({
  previewAction,
  executeAction,
  variant = 'page',
  disabled = false,
  onPendingChange,
  onImported,
}) => {
  const translate = useTranslations(I18N_NAMESPACE.transactionsImport);
  const {
    file,
    checkErrorKey,
    preview,
    previewError,
    executeError,
    isPreviewOutdated,
    isPending,
    handleFileSelect,
    handleClear,
    handlePreview,
    handleExecute,
  } = useImportFlow({ previewAction, executeAction, disabled, onPendingChange, onImported });
  const isLocked = disabled || isPending;

  return (
    <div className={styles.flow} data-variant={variant}>
      <ImportDropzone
        file={file}
        checkErrorKey={checkErrorKey}
        disabled={isLocked}
        onFileSelect={handleFileSelect}
        onClear={handleClear}
      />
      {file && !preview && (
        <div className={styles.actions}>
          <Button onClick={handlePreview} disabled={isLocked}>
            {isPending ? translate('previewing') : translate('previewButton')}
          </Button>
        </div>
      )}
      {preview && (
        <ImportPreviewPanel
          preview={preview}
          isPending={isPending}
          disabled={isLocked}
          onExecute={handleExecute}
        />
      )}
      {isPreviewOutdated && <OutdatedPreviewAlert hasNewPreview={preview !== null} />}
      {previewError && <ImportErrorPanel error={previewError} />}
      {executeError && <ImportErrorPanel error={executeError} />}
    </div>
  );
};
