'use client';

import type { FC } from 'react';

import { Pause, Play } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { RECURRING_TRANSACTION_STATUS } from '@supertool/config/src/api-limits/recurring-transaction';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { RecurringTransactionStatus } from '@supertool/core/src/api-contract/types.gen';
import { Button } from '@supertool/ui/src/button/Button';

import type { DeleteRecurringTransactionAction } from '../api/create-delete-recurring-transaction-action';
import type { PauseRecurringTransactionAction } from '../api/create-pause-recurring-transaction-action';
import type { ResumeRecurringTransactionAction } from '../api/create-resume-recurring-transaction-action';

import { ActionErrorAlert } from './recurring-transaction-row-actions/ActionErrorAlert';
import { DeleteDialog } from './recurring-transaction-row-actions/DeleteDialog';
import { useStatusChange } from './recurring-transaction-row-actions/use-status-change';
import styles from './RecurringTransactionRowActions.module.scss';

const ICON_SIZE = 16;

interface Props {
  pauseAction: PauseRecurringTransactionAction;
  resumeAction: ResumeRecurringTransactionAction;
  deleteAction: DeleteRecurringTransactionAction;
  id: string;
  status: RecurringTransactionStatus;
  listStatus: RecurringTransactionStatus | undefined;
  page: number;
  formattedAmount: string;
  formattedInterval: string;
}

export const RecurringTransactionRowActions: FC<Props> = ({
  pauseAction,
  resumeAction,
  deleteAction,
  id,
  status,
  listStatus,
  page,
  formattedAmount,
  formattedInterval,
}) => {
  const locale = useLocale();
  const translate = useTranslations(`${I18N_NAMESPACE.recurringTransactionManage}.actions`);
  const input = { id, status: listStatus, page, locale };
  const isPaused = status === RECURRING_TRANSACTION_STATUS.paused;
  const StatusIcon = isPaused ? Play : Pause;
  const { buttonRef, isPending, errorCode, handleChange } = useStatusChange({
    changeAction: isPaused ? resumeAction : pauseAction,
    input,
  });

  return (
    <>
      <div className={styles.actions}>
        {status !== RECURRING_TRANSACTION_STATUS.finished && (
          <Button
            ref={buttonRef}
            variant="ghost"
            size="icon"
            aria-label={translate(isPaused ? 'resume' : 'pause')}
            disabled={isPending}
            onClick={handleChange}
          >
            <StatusIcon size={ICON_SIZE} />
          </Button>
        )}
        <DeleteDialog
          deleteAction={deleteAction}
          input={input}
          formattedAmount={formattedAmount}
          formattedInterval={formattedInterval}
        />
      </div>
      <ActionErrorAlert code={errorCode} className={styles.message} />
    </>
  );
};
