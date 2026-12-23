'use client';

import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ActionErrorMessage } from '@supertool/entities/src/session/ui/ActionErrorMessage';
import type { ExecuteTransactionImportAction } from '@supertool/features/src/transactions-import/api/create-execute-transaction-import-action';
import type { PreviewTransactionImportAction } from '@supertool/features/src/transactions-import/api/create-preview-transaction-import-action';
import { ImportFlow } from '@supertool/features/src/transactions-import/ui/ImportFlow';
import { Alert, AlertDescription } from '@supertool/ui/src/alert/Alert';
import { Button } from '@supertool/ui/src/button/Button';
import { Typography } from '@supertool/ui/src/typography/Typography';

import styles from './CategoriesStep.module.scss';
import { useCategoriesStep } from './hooks/use-categories-step';

interface Props {
  previewImportAction: PreviewTransactionImportAction;
  executeImportAction: ExecuteTransactionImportAction;
}

export const CategoriesStep: FC<Props> = ({ previewImportAction, executeImportAction }) => {
  const translate = useTranslations(I18N_NAMESPACE.onboardingPage);
  const translateError = useTranslations(`${I18N_NAMESPACE.onboardingPage}.errors`);
  const {
    isPending,
    isActionPending,
    report,
    defaultsResult,
    errorCode,
    hasCategoriesReady,
    handleAssignDefaults,
    handleComplete,
    handleImportPendingChange,
    handleImported,
  } = useCategoriesStep();

  return (
    <div className={styles.container}>
      <Button
        onClick={handleAssignDefaults}
        disabled={isPending || defaultsResult !== null}
        variant={defaultsResult ? 'outline' : 'primary'}
      >
        {translate('useDefaultsButton')}
      </Button>

      {defaultsResult && (
        <div className={styles.result}>
          <Typography variant="body-m" fontWeight="medium">
            {translate('defaultsResultTitle')}
          </Typography>
          <Typography variant="body-s">
            {translate('defaultsResultTopLevel', { count: defaultsResult.topLevelCreated })}
          </Typography>
          <Typography variant="body-s">
            {translate('defaultsResultChildren', { count: defaultsResult.childrenCreated })}
          </Typography>
        </div>
      )}

      <div className={styles.divider}>
        <span className={styles.dividerLabel}>{translate('orDivider')}</span>
      </div>

      <div className={styles.importSection}>
        <Typography variant="body-m" fontWeight="medium">
          {translate('importSectionLabel')}
        </Typography>
        {!report && (
          <ImportFlow
            previewAction={previewImportAction}
            executeAction={executeImportAction}
            variant="embedded"
            disabled={isActionPending}
            onPendingChange={handleImportPendingChange}
            onImported={handleImported}
          />
        )}
      </div>

      {report && (
        <div className={styles.result}>
          <Typography variant="body-m" fontWeight="medium">
            {translate('importResultTitle')}
          </Typography>
          <Typography variant="body-s">
            {translate('importResultInserted', { count: report.inserted })}
          </Typography>
          <Typography variant="body-s">
            {translate('importResultSkipped', { count: report.skippedDuplicates })}
          </Typography>
          <Typography variant="body-s">
            {translate('importResultCategoriesCreated', {
              count: report.topLevelCategoriesCreated,
            })}
          </Typography>
          <Typography variant="body-s">
            {translate('importResultSubcategoriesCreated', {
              count: report.childCategoriesCreated,
            })}
          </Typography>
        </div>
      )}

      {errorCode && (
        <Alert variant="destructive">
          <AlertDescription>
            <ActionErrorMessage code={errorCode} translateError={translateError} />
          </AlertDescription>
        </Alert>
      )}

      <div className={styles.actions}>
        {hasCategoriesReady && (
          <Button onClick={handleComplete} disabled={isPending}>
            {translate('continueButton')}
          </Button>
        )}
        <Button variant="ghost" onClick={handleComplete} disabled={isPending}>
          {translate('skipButton')}
        </Button>
      </div>
    </div>
  );
};
