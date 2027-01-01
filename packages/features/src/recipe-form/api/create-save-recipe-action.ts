import 'server-only';
import { revalidatePath } from 'next/cache';

import { getRecipePath, ROUTES, SAVED_SEARCH_PARAM } from '@supertool/config/src/routes/routes';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { RecipesApi } from '@supertool/core/src/ports/backend-api';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';

import type { IngredientProblem } from '../model/ingredient-problem';
import type { RecipeFormValues } from '../model/recipe-form-schema';

import { buildRecipeRequestBody } from '../model/build-recipe-request-body';
import { findIngredientProblemList } from '../model/find-ingredient-problem-list';
import { recipeFormSchema } from '../model/recipe-form-schema';

export interface SaveRecipeInput {
  id: string | null;
  values: RecipeFormValues;
  locale: string;
}

const EMPTY_COUNT = 0;

export type SaveRecipeResult = ActionState & { ingredientProblemList?: IngredientProblem[] };

const revalidateChangedRoutes = (): void => {
  revalidatePath(ROUTES.recipes);
  revalidatePath(ROUTES.dishes);
  revalidatePath(ROUTES.diary);
};

const storeRecipe = async (recipesApi: RecipesApi, id: string | null, values: RecipeFormValues) => {
  const body = buildRecipeRequestBody(values);

  try {
    const recipe = await (id === null ? recipesApi.create(body) : recipesApi.update(id, body));

    return { status: 'stored', id: recipe.id } as const;
  } catch (error) {
    const ingredientProblemList = findIngredientProblemList(error, values.ingredientList);

    return ingredientProblemList.length === EMPTY_COUNT
      ? toActionState(error)
      : { ...toActionState(error), ingredientProblemList };
  }
};

export const createSaveRecipeAction =
  ({ backendApi: { recipes } }: Pick<ServerPorts, 'backendApi'>) =>
  async ({ id, values, locale }: SaveRecipeInput): Promise<SaveRecipeResult> => {
    const parsed = recipeFormSchema.safeParse(values);

    if (!parsed.success) {
      return { status: 'error', code: ErrorCode.ValidationError };
    }

    const result = await storeRecipe(recipes, id, parsed.data);

    if (result.status !== 'stored') {
      if ('ingredientProblemList' in result) {
        revalidatePath(ROUTES.recipes);
      }

      return result;
    }

    revalidateChangedRoutes();

    return redirect({
      href: { pathname: getRecipePath(result.id), query: { [SAVED_SEARCH_PARAM]: 'true' } },
      locale,
    });
  };

export type SaveRecipeAction = ReturnType<typeof createSaveRecipeAction>;
