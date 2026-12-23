'use client';

import type { FC, ReactNode } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import type { TransactionImportResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { ActionErrorMessage } from '@supertool/entities/src/session/ui/ActionErrorMessage';
import { useRouter } from '@supertool/lib/src/i18n-navigation/navigation';
import { Alert, AlertDescription } from '@supertool/ui/src/alert/Alert';
import { Button } from '@supertool/ui/src/button/Button';
import { Typography } from '@supertool/ui/src/typography/Typography';

import type { AssignDefaultCategoriesAction } from '../api/create-assign-default-categories-action';
import type { CompleteOnboardingAction } from '../api/create-complete-onboarding-action';

import { useCategoriesStep } from './categories-step/use-categories-step';
import styles from './CategoriesStep.module.scss';

export interface ImportSlotParams {
  disabled: boolean;
  onPendingChange: (isPending: boolean) => void;
  onImported: (report: TransactionImportResponseDto) => void;
}

interface Props {
  assignDefaultsAction: AssignDefaultCategoriesAction;
  completeAction: CompleteOnboardingAction;
  renderImport: (params: ImportSlotParams) => ReactNode;
}

export const CategoriesStep: FC<Props> = ({
  assignDefaultsAction,
  completeAction,
  renderImport,
}) => {
  const translate = useTranslations(I18N_NAMESPACE.onboardingPage);
  const translateError = useTranslations(`${I18N_NAMESPACE.onboardingPage}.errors`);
  const router = useRouter();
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
  } = useCategoriesStep({
    assignDefaultsAction,
    completeAction,
    onCompleted: () => {
      router.replace(ROUTES.dashboard);
    },
  });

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
        {!report &&
          renderImport({
            disabled: isActionPending,
            onPendingChange: handleImportPendingChange,
            onImported: handleImported,
          })}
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
