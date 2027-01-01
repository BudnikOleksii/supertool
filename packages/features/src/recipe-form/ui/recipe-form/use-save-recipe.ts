import { useLocale } from 'next-intl';
import { useRef, useState, useTransition } from 'react';

import { requestAction } from '@supertool/lib/src/i18n-navigation/request-action';

import type { CreateRecipeAction } from '../../api/create-create-recipe-action';
import type { RecipeFormValues } from '../../model/recipe-form-schema';

export const useSaveRecipe = (createAction: CreateRecipeAction) => {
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
      const result = await requestAction(async () => createAction({ values, locale }));
      isSavingRef.current = false;

      if (result.status === 'error') {
        setErrorCode(result.code);
      }
    });
  };

  return { errorCode, isPending, dismissError, save };
};
