import { useLocale } from 'next-intl';
import { useRef, useState, useTransition } from 'react';

import { requestAction } from '@supertool/lib/src/i18n-navigation/request-action';

import type { SaveRecipeAction } from '../../api/create-save-recipe-action';
import type { IngredientProblem } from '../../model/ingredient-problem';
import type { RecipeFormValues } from '../../model/recipe-form-schema';

const INGREDIENTS_REFUSED_KEY = 'ingredientsRefused';

interface UseSaveRecipeParams {
  id: string | null;
  dishId: string | null;
  saveAction: SaveRecipeAction;
  onIngredientsRefused: (problemList: IngredientProblem[]) => void;
}

export const useSaveRecipe = ({
  id,
  dishId,
  saveAction,
  onIngredientsRefused,
}: UseSaveRecipeParams) => {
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
      const result = await requestAction(async () => saveAction({ id, dishId, values, locale }));
      isSavingRef.current = false;

      if (result.status !== 'error') {
        return;
      }

      if ('ingredientProblemList' in result && result.ingredientProblemList !== undefined) {
        setErrorCode(INGREDIENTS_REFUSED_KEY);
        onIngredientsRefused(result.ingredientProblemList);
        return;
      }

      setErrorCode('dishProblem' in result ? (result.dishProblem ?? result.code) : result.code);
    });
  };

  return { errorCode, isPending, dismissError, save };
};
