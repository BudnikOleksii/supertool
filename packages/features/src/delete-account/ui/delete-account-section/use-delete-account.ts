import { zodResolver } from '@hookform/resolvers/zod';
import { useLocale } from 'next-intl';
import { unstable_rethrow } from 'next/navigation';
import { useCallback, useMemo, useRef, useState, useTransition } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { useFocusAfterPending } from '@supertool/lib/src/focus-after-pending/use-focus-after-pending';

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
  const confirmRef = useFocusAfterPending(isPending);
  const isRunningRef = useRef(false);

  const allowRetry = useCallback((failureCode: string): void => {
    isRunningRef.current = false;
    setErrorCode(failureCode);
  }, []);

  const handleConfirm = useCallback((): void => {
    if (isRunningRef.current) {
      return;
    }

    isRunningRef.current = true;
    setErrorCode(null);
    startTransition(async () => {
      try {
        const result = await deleteAction({ locale });

        if (result.status === 'error') {
          allowRetry(result.code);
        }
      } catch (error) {
        unstable_rethrow(error);
        allowRetry(DELETE_ACCOUNT_FAILED_CODE);
      }
    });
  }, [deleteAction, locale, allowRetry]);

  const clearError = useCallback((): void => {
    setErrorCode(null);
  }, []);

  return { confirmRef, errorCode, isPending, handleConfirm, clearError };
};

interface UseDeleteAccountParams {
  email: string;
  deleteAction: DeleteAccountAction;
}

export const useDeleteAccount = ({ email, deleteAction }: UseDeleteAccountParams) => {
  const [isOpen, setIsOpen] = useState(false);
  const { reset, ...confirmationForm } = useConfirmationForm(email);
  const { clearError, isPending, ...deleteRequest } = useDeleteRequest(deleteAction);

  const handleOpenChange = useCallback(
    (open: boolean): void => {
      if (isPending) {
        return;
      }

      setIsOpen(open);

      if (!open) {
        reset();
        clearError();
      }
    },
    [isPending, reset, clearError],
  );

  return { isOpen, ...confirmationForm, ...deleteRequest, isPending, handleOpenChange };
};
