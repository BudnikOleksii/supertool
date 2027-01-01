'use client';

import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { RecipeResponseDto } from '@supertool/core/src/api-contract/types.gen';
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

import type { DeleteRecipeAction } from '../api/create-delete-recipe-action';

import { useDeleteRecipe } from './delete-recipe-button/use-delete-recipe';
import styles from './DeleteRecipeButton.module.scss';

interface Props {
  recipe: Pick<RecipeResponseDto, 'id' | 'name' | 'dishId'>;
  deleteAction: DeleteRecipeAction;
}

export const DeleteRecipeButton: FC<Props> = ({ recipe: { id, name, dishId }, deleteAction }) => {
  const translate = useTranslations(I18N_NAMESPACE.recipeDelete);
  const translateError = useTranslations(`${I18N_NAMESPACE.recipeDelete}.errors`);
  const { confirmRef, isOpen, isPending, errorCode, handleOpenChange, handleConfirm } =
    useDeleteRecipe({ id, deleteAction });

  return (
    <AlertDialog open={isOpen} onOpenChange={handleOpenChange}>
      <AlertDialogTrigger asChild>
        <Button variant="outline">{translate('trigger')}</Button>
      </AlertDialogTrigger>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle>{translate('title')}</AlertDialogTitle>
          <AlertDialogDescription className={styles.description}>
            {translate(dishId === null ? 'description' : 'descriptionWithDish', { name })}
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
              {translate('cancel')}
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
              {translate('confirm')}
            </Button>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
