import 'server-only';
import type { RecipesApi } from '@supertool/core/src/ports/backend-api';
import type { RecipeListPlace } from '@supertool/features/src/recipes-list/model/recipe-list-place';
import { parseRecipesSearchParams } from '@supertool/features/src/recipes-list/model/recipe-list-place';

import type { PageSearchParams } from './page-search-params';

import { getServerPorts } from '../composition/get-server-ports';
import { requireProfile } from '../guards/require-profile';

interface LoadRecipesPageParams {
  locale: string;
  searchParams: PageSearchParams;
}

export interface RecipesPageData {
  recipesApi: RecipesApi;
  place: RecipeListPlace;
}

export const loadRecipesPage = async ({
  locale,
  searchParams,
}: LoadRecipesPageParams): Promise<RecipesPageData> => {
  const { backendApi } = await getServerPorts();

  await requireProfile({ backendApi, locale });

  return { recipesApi: backendApi.recipes, place: parseRecipesSearchParams(searchParams) };
};
