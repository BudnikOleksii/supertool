import 'server-only';
import { DELETED_SEARCH_PARAM } from '@supertool/config/src/routes/routes';
import type { RecipesApi } from '@supertool/core/src/ports/backend-api';
import type { RecipeListPlace } from '@supertool/features/src/recipes-list/model/parse-recipes-search-params';
import { parseRecipesSearchParams } from '@supertool/features/src/recipes-list/model/parse-recipes-search-params';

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
  isDeleted: boolean;
}

export const loadRecipesPage = async ({
  locale,
  searchParams,
}: LoadRecipesPageParams): Promise<RecipesPageData> => {
  const { backendApi } = await getServerPorts();

  await requireProfile({ backendApi, locale });

  return {
    recipesApi: backendApi.recipes,
    place: parseRecipesSearchParams(searchParams),
    isDeleted: searchParams[DELETED_SEARCH_PARAM] !== undefined,
  };
};
