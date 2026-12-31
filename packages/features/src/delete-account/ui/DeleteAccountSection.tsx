'use client';

import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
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
import { Field, FieldError, FieldLabel, FieldTitle } from '@supertool/ui/src/field/Field';
import { Input } from '@supertool/ui/src/input/Input';

import type { DeleteAccountAction } from '../api/create-delete-account-action';

import {
  DELETE_ACCOUNT_FAILED_CODE,
  useDeleteAccount,
} from './delete-account-section/use-delete-account';
import styles from './DeleteAccountSection.module.scss';

interface Props {
  email: string;
  deleteAction: DeleteAccountAction;
}

export const DeleteAccountSection: FC<Props> = ({ email, deleteAction }) => {
  const translate = useTranslations(I18N_NAMESPACE.deleteAccount);
  const translateError = useTranslations(`${I18N_NAMESPACE.deleteAccount}.errors`);
  const {
    confirmRef,
    isOpen,
    errorCode,
    isPending,
    isMatch,
    hasConfirmationValue,
    register,
    handleSubmit,
    errors,
    handleConfirm,
    handleOpenChange,
  } = useDeleteAccount({ email, deleteAction });

  return (
    <div className={styles.section}>
      <AlertDialog open={isOpen} onOpenChange={handleOpenChange}>
        <AlertDialogTrigger asChild>
          <Button variant="destructive">{translate('openButton')}</Button>
        </AlertDialogTrigger>
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle>{translate('title')}</AlertDialogTitle>
            <AlertDialogDescription>{translate('description')}</AlertDialogDescription>
          </AlertDialogHeader>

          <form onSubmit={handleSubmit(handleConfirm)} className={styles.form} noValidate>
            <Field>
              <FieldLabel htmlFor="delete-account-confirmation">
                <FieldTitle>{translate('confirmLabel', { email })}</FieldTitle>
              </FieldLabel>
              <Input
                id="delete-account-confirmation"
                autoComplete="off"
                placeholder={translate('confirmPlaceholder')}
                error={hasConfirmationValue && !isMatch}
                aria-invalid={hasConfirmationValue && !isMatch}
                {...register('confirmation')}
              />
              {hasConfirmationValue && errors.confirmation?.message && (
                <FieldError errors={[{ message: translateError(errors.confirmation.message) }]} />
              )}
            </Field>

            {errorCode !== null && (
              <Alert variant="destructive">
                <AlertDescription>
                  <ActionErrorMessage
                    code={errorCode}
                    translateError={translateError}
                    fallbackKey={DELETE_ACCOUNT_FAILED_CODE}
                  />
                </AlertDescription>
              </Alert>
            )}

            <AlertDialogFooter>
              <AlertDialogCancel>
                <Button variant="outline" type="button" disabled={isPending}>
                  {translate('cancelButton')}
                </Button>
              </AlertDialogCancel>
              <AlertDialogAction
                ref={confirmRef}
                onClick={(event) => {
                  event.preventDefault();
                  void handleSubmit(handleConfirm)();
                }}
              >
                <Button variant="destructive" type="button" disabled={!isMatch || isPending}>
                  {translate('confirmButton')}
                </Button>
              </AlertDialogAction>
            </AlertDialogFooter>
          </form>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
