import 'server-only';
import { notFound } from 'next/navigation';

import { DISH_SEARCH_PARAM } from '@supertool/config/src/routes/routes';
import type { FetchDishChoiceResult } from '@supertool/entities/src/dish/api/fetch-dish-choice';
import { fetchDishChoice } from '@supertool/entities/src/dish/api/fetch-dish-choice';
import type { FetchRecipeResult } from '@supertool/features/src/recipe-view/api/fetch-recipe';
import { fetchRecipe } from '@supertool/features/src/recipe-view/api/fetch-recipe';

import type { PageSearchParams } from './page-search-params';

import { getServerPorts } from '../composition/get-server-ports';
import { requireProfile } from '../guards/require-profile';

interface LoadRecipeNewPageParams {
  locale: string;
  searchParams: PageSearchParams;
}

interface LoadRecipeEditPageParams {
  locale: string;
  id: string;
}

interface RecipeNewPageData {
  dishId: string | null;
  dishChoice: FetchDishChoiceResult;
}

interface RecipeEditPageData {
  dishChoice: FetchDishChoiceResult;
  recipeResult: Exclude<FetchRecipeResult, { status: 'notFound' }>;
}

export const loadRecipeNewPage = async ({
  locale,
  searchParams,
}: LoadRecipeNewPageParams): Promise<RecipeNewPageData> => {
  const { backendApi } = await getServerPorts();

  await requireProfile({ backendApi, locale });

  const dishId = searchParams[DISH_SEARCH_PARAM];

  return {
    dishId: typeof dishId === 'string' ? dishId : null,
    dishChoice: await fetchDishChoice(backendApi.dishes, locale),
  };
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
