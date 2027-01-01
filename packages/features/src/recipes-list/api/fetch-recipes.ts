import 'server-only';
import { cache } from 'react';

import { DEFAULT_PAGE_SIZE } from '@supertool/config/src/api-limits/pagination';
import type { RecipeListResponseDto } from '@supertool/core/src/api-contract/types.gen';
import type { RecipesApi } from '@supertool/core/src/ports/backend-api';
import { toReadFailure } from '@supertool/lib/src/i18n-navigation/to-read-failure';

export type FetchRecipesResult =
  | { status: 'success'; recipes: RecipeListResponseDto }
  | { status: 'error' };

export const fetchRecipes = cache(
  async (recipesApi: RecipesApi, page: number, locale: string): Promise<FetchRecipesResult> => {
    try {
      return {
        status: 'success',
        recipes: await recipesApi.findAll({ page, limit: DEFAULT_PAGE_SIZE }),
      };
    } catch (error) {
      return toReadFailure(error, locale);
    }
  },
);
