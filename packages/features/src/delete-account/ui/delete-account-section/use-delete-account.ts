import { zodResolver } from '@hookform/resolvers/zod';
import { useLocale } from 'next-intl';
import { unstable_rethrow } from 'next/navigation';
import { useCallback, useMemo, useState, useTransition } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import type { DeleteAccountAction } from '../../api/create-delete-account-action';
import type { DeleteAccountFormValues } from '../../model/delete-account-form-schema';

import { createDeleteAccountFormSchema } from '../../model/delete-account-form-schema';

export const DELETE_ACCOUNT_FAILED_CODE = 'deleteAccountFailed';

const useConfirmationForm = (email: string) => {
  const schema = useMemo(() => createDeleteAccountFormSchema(email), [email]);

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = useForm<DeleteAccountFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { confirmation: '' },
    mode: 'onChange',
  });

  const confirmation = useWatch({ control, name: 'confirmation' });

  return {
    register,
    handleSubmit,
    reset,
    errors,
    isMatch: confirmation === email,
    hasConfirmationValue: confirmation !== '',
  };
};

const useDeleteRequest = (deleteAction: DeleteAccountAction) => {
  const locale = useLocale();
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleConfirm = useCallback((): void => {
    setErrorCode(null);
    startTransition(async () => {
      try {
        const result = await deleteAction({ locale });

        if (result.status === 'error') {
          setErrorCode(result.code);
        }
      } catch (error) {
        unstable_rethrow(error);
        setErrorCode(DELETE_ACCOUNT_FAILED_CODE);
      }
    });
  }, [deleteAction, locale]);

  const clearError = useCallback((): void => {
    setErrorCode(null);
  }, []);

  return { errorCode, isPending, handleConfirm, clearError };
};

interface UseDeleteAccountParams {
  email: string;
  deleteAction: DeleteAccountAction;
}

export const useDeleteAccount = ({ email, deleteAction }: UseDeleteAccountParams) => {
  const [isOpen, setIsOpen] = useState(false);
  const { reset, ...confirmationForm } = useConfirmationForm(email);
  const { clearError, ...deleteRequest } = useDeleteRequest(deleteAction);

  const handleOpenChange = useCallback(
    (open: boolean): void => {
      setIsOpen(open);

      if (!open) {
        reset();
        clearError();
      }
    },
    [reset, clearError],
  );

  return { isOpen, ...confirmationForm, ...deleteRequest, handleOpenChange };
};
