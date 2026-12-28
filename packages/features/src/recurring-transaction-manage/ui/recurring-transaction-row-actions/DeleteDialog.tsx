import type { FC } from 'react';

import { Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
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
import { Button } from '@supertool/ui/src/button/Button';

import type { DeleteRecurringTransactionAction } from '../../api/create-delete-recurring-transaction-action';
import type { ManageRecurringTransactionInput } from '../../model/manage-recurring-transaction-input';

import { ActionErrorAlert } from './ActionErrorAlert';
import { useDeleteRecurringTransaction } from './use-delete-recurring-transaction';

const ICON_SIZE = 16;

interface Props {
  deleteAction: DeleteRecurringTransactionAction;
  input: ManageRecurringTransactionInput;
  formattedAmount: string;
  formattedInterval: string;
}

export const DeleteDialog: FC<Props> = ({
  deleteAction,
  input,
  formattedAmount,
  formattedInterval,
}) => {
  const translate = useTranslations(I18N_NAMESPACE.recurringTransactionManage);
  const { confirmRef, isOpen, isPending, errorCode, handleOpenChange, handleConfirm } =
    useDeleteRecurringTransaction({ deleteAction, input });

  return (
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
            {translate('dialog.description', {
              amount: formattedAmount,
              interval: formattedInterval,
            })}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <ActionErrorAlert code={errorCode} />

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
  );
};
