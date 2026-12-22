'use client';

import type { FC } from 'react';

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
} from '@supertool/ui/src/alert-dialog/AlertDialog';
import { Alert, AlertDescription } from '@supertool/ui/src/alert/Alert';
import { Button } from '@supertool/ui/src/button/Button';
import { ActionErrorMessage } from '@supertool/widgets/src/action-error/ui/ActionErrorMessage';

import type { DialogMessage } from './hooks/use-bulk-delete';

interface Props {
  open: boolean;
  count: number;
  isPending: boolean;
  message: DialogMessage | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}

export const BulkDeleteConfirmDialog: FC<Props> = ({
  open,
  count,
  isPending,
  message,
  onOpenChange,
  onConfirm,
}) => {
  const translate = useTranslations(`${I18N_NAMESPACE.transactionsPage}.bulkDelete`);
  const translateError = useTranslations(`${I18N_NAMESPACE.transactionsPage}.errors`);

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle>{translate('confirmTitle')}</AlertDialogTitle>
          <AlertDialogDescription>{translate('confirmBody', { count })}</AlertDialogDescription>
        </AlertDialogHeader>

        {message !== null && (
          <Alert variant="destructive">
            <AlertDescription>
              {message.kind === 'totalFailure' ? (
                translate('totalFailure', { failed: message.failedCount })
              ) : (
                <ActionErrorMessage code={message.code} translateError={translateError} />
              )}
            </AlertDescription>
          </Alert>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel>
            <Button variant="outline" disabled={isPending}>
              {translate('cancel')}
            </Button>
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={(event) => {
              event.preventDefault();
              onConfirm();
            }}
          >
            <Button variant="destructive" disabled={isPending}>
              {translate('confirm')}
            </Button>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
