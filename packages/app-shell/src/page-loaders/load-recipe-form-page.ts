import 'server-only';
import { notFound } from 'next/navigation';

import type { FetchDishChoiceResult } from '@supertool/entities/src/dish/api/fetch-dish-choice';
import { fetchDishChoice } from '@supertool/entities/src/dish/api/fetch-dish-choice';
import type { FetchRecipeResult } from '@supertool/features/src/recipe-view/api/fetch-recipe';
import { fetchRecipe } from '@supertool/features/src/recipe-view/api/fetch-recipe';

import { getServerPorts } from '../composition/get-server-ports';
import { requireProfile } from '../guards/require-profile';

interface LoadRecipeNewPageParams {
  locale: string;
}

interface LoadRecipeEditPageParams extends LoadRecipeNewPageParams {
  id: string;
}

interface RecipeNewPageData {
  dishChoice: FetchDishChoiceResult;
}

interface RecipeEditPageData extends RecipeNewPageData {
  recipeResult: Exclude<FetchRecipeResult, { status: 'notFound' }>;
}

export const loadRecipeNewPage = async ({
  locale,
}: LoadRecipeNewPageParams): Promise<RecipeNewPageData> => {
  const { backendApi } = await getServerPorts();

  await requireProfile({ backendApi, locale });

  return { dishChoice: await fetchDishChoice(backendApi.dishes, locale) };
};

export const loadRecipeEditPage = async ({
  locale,
  id,
}: LoadRecipeEditPageParams): Promise<RecipeEditPageData> => {
  const { backendApi } = await getServerPorts();

  await requireProfile({ backendApi, locale });

  const [recipeResult, dishChoice] = await Promise.all([
    fetchRecipe(backendApi.recipes, id, locale),
    fetchDishChoice(backendApi.dishes, locale),
  ]);

  if (recipeResult.status === 'notFound') {
    return notFound();
  }

  return { recipeResult, dishChoice };
};
