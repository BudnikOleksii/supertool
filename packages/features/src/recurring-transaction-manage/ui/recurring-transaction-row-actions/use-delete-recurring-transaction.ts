import type { RefObject } from 'react';

import { useState, useTransition } from 'react';

import { UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';

import type { DeleteRecurringTransactionAction } from '../../api/create-delete-recurring-transaction-action';
import type { ManageRecurringTransactionInput } from '../../model/manage-recurring-transaction-input';

import { useFocusAfterPending } from './use-focus-after-pending';

interface UseDeleteRecurringTransactionParams {
  deleteAction: DeleteRecurringTransactionAction;
  input: ManageRecurringTransactionInput;
}

interface UseDeleteRecurringTransactionResult {
  confirmRef: RefObject<HTMLButtonElement | null>;
  isOpen: boolean;
  isPending: boolean;
  errorCode: string | null;
  handleOpenChange: (isNextOpen: boolean) => void;
  handleConfirm: () => void;
}

export const useDeleteRecurringTransaction = ({
  deleteAction,
  input,
}: UseDeleteRecurringTransactionParams): UseDeleteRecurringTransactionResult => {
  const [isOpen, setIsOpen] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const confirmRef = useFocusAfterPending({ isPending, isEnabled: errorCode !== null });

  const handleOpenChange = (isNextOpen: boolean): void => {
    if (isPending) {
      return;
    }

    setIsOpen(isNextOpen);

    if (isNextOpen) {
      setErrorCode(null);
    }
  };

  const handleConfirm = (): void => {
    setErrorCode(null);
    startTransition(async () => {
      const result = await deleteAction(input);

      if (result.status === 'success') {
        setIsOpen(false);
        return;
      }

      setErrorCode(result.status === 'error' ? result.code : UNKNOWN_ERROR_CODE);
    });
  };

  return { confirmRef, isOpen, isPending, errorCode, handleOpenChange, handleConfirm };
};
