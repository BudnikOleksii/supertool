import { useState, useTransition } from 'react';

import { UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { useFocusAfterPending } from '@supertool/lib/src/focus-after-pending/use-focus-after-pending';
import { requestAction } from '@supertool/lib/src/i18n-navigation/request-action';

import type { DeleteDishAction, DeleteDishInput } from '../../api/create-delete-dish-action';

interface UseDeleteDishParams {
  deleteAction: DeleteDishAction;
  input: DeleteDishInput;
  onOpen: () => void;
}

export const useDeleteDish = ({ deleteAction, input, onOpen }: UseDeleteDishParams) => {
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
      onOpen();
    }
  };

  const handleConfirm = (): void => {
    setErrorCode(null);
    startTransition(async () => {
      const result = await requestAction(async () => deleteAction(input));

      if (result.status === 'success') {
        setIsOpen(false);
        return;
      }

      setErrorCode(result.status === 'error' ? result.code : UNKNOWN_ERROR_CODE);
    });
  };

  return { confirmRef, isOpen, isPending, errorCode, handleOpenChange, handleConfirm };
};
