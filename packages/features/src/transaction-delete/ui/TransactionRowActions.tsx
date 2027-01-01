'use client';

import type { FC } from 'react';

import { Copy, Pencil, Trash2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { FIRST_PAGE } from '@supertool/config/src/api-limits/pagination';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import {
  COPY_FROM_SEARCH_PARAM,
  getTransactionEditPath,
  ROUTES,
} from '@supertool/config/src/routes/routes';
import { PERIOD_SEARCH_PARAM } from '@supertool/entities/src/period/model/search-params';
import { ActionErrorMessage } from '@supertool/entities/src/session/ui/ActionErrorMessage';
import type { TransactionViewParams } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';
import { buildTransactionsRedirectQuery } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';
import { Link } from '@supertool/lib/src/i18n-navigation/navigation';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@supertool/ui/src/alert-dialog/AlertDialog';
import { Alert, AlertDescription } from '@supertool/ui/src/alert/Alert';
import { Button } from '@supertool/ui/src/button/Button';

import type { DeleteTransactionAction } from '../api/create-delete-transaction-action';

import { useDeleteTransaction } from './transaction-row-actions/use-delete-transaction';
import styles from './TransactionRowActions.module.scss';

const ICON_SIZE = 16;

interface Props {
  deleteAction: DeleteTransactionAction;
  id: string;
  period: string;
  isAllMonths: boolean;
  page: number;
  view: TransactionViewParams;
  formattedAmount: string;
  formattedDate: string;
}

export const TransactionRowActions: FC<Props> = ({
  deleteAction,
  id,
  period,
  isAllMonths,
  page,
  view,
  formattedAmount,
  formattedDate,
}) => {
  const locale = useLocale();
  const translate = useTranslations(I18N_NAMESPACE.transactionDelete);
  const translateError = useTranslations(`${I18N_NAMESPACE.transactionDelete}.errors`);
  const formQuery = {
    [PERIOD_SEARCH_PARAM]: period,
    ...buildTransactionsRedirectQuery(isAllMonths ? FIRST_PAGE : page, view),
  };
  const { confirmRef, isOpen, isPending, errorCode, handleOpenChange, handleConfirm } =
    useDeleteTransaction({
      deleteAction,
      input: { id, period, isAllMonths, page, locale, view },
    });

  return (
    <div className={styles.actions}>
      <Button
        component={Link}
        href={{
          pathname: ROUTES.transactionsNew,
          query: { [COPY_FROM_SEARCH_PARAM]: id, ...formQuery },
        }}
        variant="ghost"
        size="icon"
        aria-label={translate('actions.copy')}
      >
        <Copy size={ICON_SIZE} />
      </Button>
      <Button
        component={Link}
        href={{ pathname: getTransactionEditPath(id), query: formQuery }}
        variant="ghost"
        size="icon"
        aria-label={translate('actions.edit')}
      >
        <Pencil size={ICON_SIZE} />
      </Button>
      <AlertDialog open={isOpen} onOpenChange={handleOpenChange}>
        <AlertDialogTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={translate('actions.delete')}>
            <Trash2 size={ICON_SIZE} />
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle>{translate('dialog.title')}</AlertDialogTitle>
            <AlertDialogDescription>
              {translate('dialog.description', { amount: formattedAmount, date: formattedDate })}
            </AlertDialogDescription>
          </AlertDialogHeader>

          {errorCode !== null && (
            <Alert variant="destructive">
              <AlertDescription>
                <ActionErrorMessage code={errorCode} translateError={translateError} />
              </AlertDescription>
            </Alert>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel>
              <Button variant="outline" disabled={isPending}>
                {translate('dialog.cancel')}
              </Button>
            </AlertDialogCancel>
            <AlertDialogAction
              ref={confirmRef}
              onClick={(event) => {
                event.preventDefault();
                handleConfirm();
              }}
            >
              <Button variant="destructive" disabled={isPending}>
                {translate('dialog.confirm')}
              </Button>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
