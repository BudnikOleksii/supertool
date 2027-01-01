import { useLocale } from 'next-intl';
import { useRef, useState, useTransition } from 'react';

import { requestAction } from '@supertool/lib/src/i18n-navigation/request-action';

import type { SaveRecipeAction } from '../../api/create-save-recipe-action';
import type { RecipeFormValues } from '../../model/recipe-form-schema';

interface UseSaveRecipeParams {
  id: string | null;
  saveAction: SaveRecipeAction;
}

export const useSaveRecipe = ({ id, saveAction }: UseSaveRecipeParams) => {
  const locale = useLocale();
  const isSavingRef = useRef(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const dismissError = (): void => {
    setErrorCode(null);
  };

  const save = (values: RecipeFormValues): void => {
    if (isSavingRef.current) {
      return;
    }

    isSavingRef.current = true;
    startTransition(async () => {
      const result = await requestAction(async () => saveAction({ id, values, locale }));
      isSavingRef.current = false;

      if (result.status === 'error') {
        setErrorCode(result.code);
      }
    });
  };

  return { errorCode, isPending, dismissError, save };
};
