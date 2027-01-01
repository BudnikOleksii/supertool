import 'server-only';
import { cache } from 'react';

import { DEFAULT_PAGE_SIZE } from '@supertool/config/src/api-limits/pagination';
import type { RecipeListResponseDto } from '@supertool/core/src/api-contract/types.gen';
import type { RecipesApi } from '@supertool/core/src/ports/backend-api';
import { toReadFailure } from '@supertool/lib/src/i18n-navigation/to-read-failure';

import type { RecipeListPlace } from '../model/parse-recipes-search-params';

export type FetchRecipesResult =
  | { status: 'success'; recipes: RecipeListResponseDto }
  | { status: 'error' };

export const fetchRecipes = cache(
  async (
    recipesApi: RecipesApi,
    { search, page }: RecipeListPlace,
    locale: string,
  ): Promise<FetchRecipesResult> => {
    try {
      return {
        status: 'success',
        recipes: await recipesApi.findAll({
          page,
          limit: DEFAULT_PAGE_SIZE,
          ...(search === undefined ? {} : { search }),
        }),
      };
    } catch (error) {
      return toReadFailure(error, locale);
    }
  },
);
