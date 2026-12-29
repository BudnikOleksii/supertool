import type { RefObject } from 'react';

import { useState, useTransition } from 'react';

import { useFocusAfterPending } from '@supertool/lib/src/focus-after-pending/use-focus-after-pending';

import type { DeleteRecurringTransactionAction } from '../../api/create-delete-recurring-transaction-action';
import type { ManageRecurringTransactionInput } from '../../model/manage-recurring-transaction-input';

import { fetchActionErrorCode } from './fetch-action-error-code';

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
  const confirmRef = useFocusAfterPending(isPending);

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
      const nextErrorCode = await fetchActionErrorCode(() => deleteAction(input));

      setErrorCode(nextErrorCode);
      setIsOpen(nextErrorCode !== null);
    });
  };

  return { confirmRef, isOpen, isPending, errorCode, handleOpenChange, handleConfirm };
};
