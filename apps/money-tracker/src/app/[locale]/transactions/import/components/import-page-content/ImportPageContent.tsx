'use client';

import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ImportDropzone } from '@supertool/features/src/transactions-import/ui/import-flow/ImportDropzone';
import { ImportErrorPanel } from '@supertool/features/src/transactions-import/ui/import-flow/ImportErrorPanel';
import { ImportPreviewPanel } from '@supertool/features/src/transactions-import/ui/import-flow/ImportPreviewPanel';
import { ImportResultPanel } from '@supertool/features/src/transactions-import/ui/transactions-import/ImportResultPanel';
import { Button } from '@supertool/ui/src/button/Button';

import { useImportFlow } from '../../../../../../hooks/use-import-flow';
import styles from './ImportPageContent.module.scss';

export const ImportPageContent: FC = () => {
  const translate = useTranslations(I18N_NAMESPACE.transactionsImportPage);
  const {
    file,
    checkErrorKey,
    preview,
    previewError,
    report,
    executeError,
    isPending,
    handleFileSelect,
    handleClear,
    handlePreview,
    handleExecute,
  } = useImportFlow();

  if (report) {
    return <ImportResultPanel report={report} />;
  }

  return (
    <div className={styles.content}>
      <ImportDropzone
        file={file}
        checkErrorKey={checkErrorKey}
        disabled={isPending}
        onFileSelect={handleFileSelect}
        onClear={handleClear}
      />
      {file && !preview && (
        <div className={styles.actions}>
          <Button onClick={handlePreview} disabled={isPending}>
            {isPending ? translate('previewing') : translate('previewButton')}
          </Button>
        </div>
      )}
      {previewError && <ImportErrorPanel error={previewError} />}
      {preview && (
        <ImportPreviewPanel preview={preview} isPending={isPending} onExecute={handleExecute} />
      )}
      {executeError && <ImportErrorPanel error={executeError} />}
    </div>
  );
};
