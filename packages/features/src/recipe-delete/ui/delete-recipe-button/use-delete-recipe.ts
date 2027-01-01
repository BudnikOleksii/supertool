import { useLocale } from 'next-intl';
import { useState, useTransition } from 'react';

import { useFocusAfterPending } from '@supertool/lib/src/focus-after-pending/use-focus-after-pending';
import { requestAction } from '@supertool/lib/src/i18n-navigation/request-action';

import type { DeleteRecipeAction } from '../../api/create-delete-recipe-action';

interface UseDeleteRecipeParams {
  id: string;
  deleteAction: DeleteRecipeAction;
}

export const useDeleteRecipe = ({ id, deleteAction }: UseDeleteRecipeParams) => {
  const locale = useLocale();
  const [isOpen, setIsOpen] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const confirmRef = useFocusAfterPending(isPending);

  const handleOpenChange = (isNextOpen: boolean): void => {
    if (!isPending) {
      setIsOpen(isNextOpen);
      setErrorCode(null);
    }
  };

  const handleConfirm = (): void => {
    setErrorCode(null);
    startTransition(async () => {
      const result = await requestAction(async () => deleteAction({ id, locale }));

      if (result.status === 'error') {
        setErrorCode(result.code);
      }
    });
  };

  return { confirmRef, isOpen, isPending, errorCode, handleOpenChange, handleConfirm };
};
