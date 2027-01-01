import 'server-only';
import { revalidatePath } from 'next/cache';

import { getRecipePath, ROUTES, SAVED_SEARCH_PARAM } from '@supertool/config/src/routes/routes';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { RecipesApi } from '@supertool/core/src/ports/backend-api';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';

import type { RecipeFormValues } from '../model/recipe-form-schema';

import { buildRecipeRequestBody } from '../model/build-recipe-request-body';
import { recipeFormSchema } from '../model/recipe-form-schema';

export interface CreateRecipeInput {
  values: RecipeFormValues;
  locale: string;
}

const storeRecipe = async (recipesApi: RecipesApi, values: RecipeFormValues) => {
  try {
    const { id } = await recipesApi.create(buildRecipeRequestBody(values));

    return { status: 'stored', id } as const;
  } catch (error) {
    return toActionState(error);
  }
};

export const createCreateRecipeAction =
  ({ backendApi: { recipes } }: Pick<ServerPorts, 'backendApi'>) =>
  async ({ values, locale }: CreateRecipeInput): Promise<ActionState> => {
    const parsed = recipeFormSchema.safeParse(values);

    if (!parsed.success) {
      return { status: 'error', code: ErrorCode.ValidationError };
    }

    const result = await storeRecipe(recipes, parsed.data);

    if (result.status !== 'stored') {
      return result;
    }

    revalidatePath(ROUTES.recipes);

    return redirect({
      href: { pathname: getRecipePath(result.id), query: { [SAVED_SEARCH_PARAM]: 'true' } },
      locale,
    });
  };

export type CreateRecipeAction = ReturnType<typeof createCreateRecipeAction>;
