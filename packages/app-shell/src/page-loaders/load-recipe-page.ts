import 'server-only';
import { notFound } from 'next/navigation';

import { SAVED_SEARCH_PARAM } from '@supertool/config/src/routes/routes';
import type { FetchRecipeResult } from '@supertool/features/src/recipe-view/api/fetch-recipe';
import { fetchRecipe } from '@supertool/features/src/recipe-view/api/fetch-recipe';

import type { PageSearchParams } from './page-search-params';

import { getServerPorts } from '../composition/get-server-ports';
import { requireProfile } from '../guards/require-profile';

interface LoadRecipePageParams {
  locale: string;
  id: string;
  searchParams: PageSearchParams;
}

export interface RecipePageData {
  recipeResult: Exclude<FetchRecipeResult, { status: 'notFound' }>;
  isSaved: boolean;
}

export const loadRecipePage = async ({
  locale,
  id,
  searchParams,
}: LoadRecipePageParams): Promise<RecipePageData> => {
  const { backendApi } = await getServerPorts();

  await requireProfile({ backendApi, locale });

  const recipeResult = await fetchRecipe(backendApi.recipes, id, locale);

  if (recipeResult.status === 'notFound') {
    return notFound();
  }

  return { recipeResult, isSaved: searchParams[SAVED_SEARCH_PARAM] !== undefined };
};
