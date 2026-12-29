'use client';

import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ActionErrorMessage } from '@supertool/entities/src/session/ui/ActionErrorMessage';
import { useFocusAfterPending } from '@supertool/lib/src/focus-after-pending/use-focus-after-pending';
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

import type { DialogMessage } from './use-bulk-delete';
import type { BulkDeleteItemKind } from './use-item-translations';

import { useItemTranslations } from './use-item-translations';

interface Props {
  itemKind: BulkDeleteItemKind;
  open: boolean;
  count: number;
  isPending: boolean;
  message: DialogMessage | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}

export const BulkDeleteConfirmDialog: FC<Props> = ({
  itemKind,
  open,
  count,
  isPending,
  message,
  onOpenChange,
  onConfirm,
}) => {
  const translate = useTranslations(I18N_NAMESPACE.bulkDelete);
  const translateItem = useItemTranslations(itemKind);
  const translateError = useTranslations(`${I18N_NAMESPACE.bulkDelete}.errors`);
  const confirmRef = useFocusAfterPending(isPending);

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle>{translateItem('confirmTitle')}</AlertDialogTitle>
          <AlertDialogDescription>{translateItem('confirmBody', { count })}</AlertDialogDescription>
        </AlertDialogHeader>

        {message !== null && (
          <Alert variant="destructive">
            <AlertDescription>
              {message.kind === 'totalFailure' ? (
                translateItem('totalFailure', { failed: message.failedCount })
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
            ref={confirmRef}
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
