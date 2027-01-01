'use client';

import type { FC } from 'react';

import { Trash2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { DishResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { ActionErrorMessage } from '@supertool/entities/src/session/ui/ActionErrorMessage';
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

import type { DeleteDishAction } from '../../api/create-delete-dish-action';
import type { DishListPlace } from '../../model/parse-dishes-search-params';

import { useDishFormContext } from '../form-context/dish-form-context';
import styles from './DeleteDishButton.module.scss';
import { useDeleteDish } from './use-delete-dish';

const ICON_SIZE = 16;

interface Props {
  dish: DishResponseDto;
  place: DishListPlace;
  deleteAction: DeleteDishAction;
}

export const DeleteDishButton: FC<Props> = ({ dish: { id, name }, place, deleteAction }) => {
  const locale = useLocale();
  const translate = useTranslations(I18N_NAMESPACE.dishesManage);
  const translateError = useTranslations(`${I18N_NAMESPACE.dishesManage}.errors`);
  const { clearSavedName } = useDishFormContext();
  const { confirmRef, isOpen, isPending, errorCode, handleOpenChange, handleConfirm } =
    useDeleteDish({ deleteAction, input: { id, place, locale }, onOpen: clearSavedName });

  return (
    <AlertDialog open={isOpen} onOpenChange={handleOpenChange}>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={translate('actions.delete', { name })}>
          <Trash2 size={ICON_SIZE} />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle>{translate('delete.title')}</AlertDialogTitle>
          <AlertDialogDescription className={styles.description}>
            {translate('delete.description', { name })}
          </AlertDialogDescription>
        </AlertDialogHeader>

        {errorCode !== null && (
          <Alert variant="destructive">
            <AlertDescription>
              <ActionErrorMessage
                code={errorCode === ErrorCode.Conflict ? 'deleteRefused' : errorCode}
                translateError={translateError}
              />
            </AlertDescription>
          </Alert>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel>
            <Button variant="outline" disabled={isPending}>
              {translate('delete.cancel')}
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
              {translate('delete.confirm')}
            </Button>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
