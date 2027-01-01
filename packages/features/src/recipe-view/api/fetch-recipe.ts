import 'server-only';
import { cache } from 'react';

import type { RecipeResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { RecipesApi } from '@supertool/core/src/ports/backend-api';
import { toReadFailure } from '@supertool/lib/src/i18n-navigation/to-read-failure';

const NOT_FOUND_CODES = new Set<string>([ErrorCode.NotFound, ErrorCode.ValidationError]);

export type FetchRecipeResult =
  | { status: 'success'; recipe: RecipeResponseDto }
  | { status: 'notFound' }
  | { status: 'error' };

export const fetchRecipe = cache(
  async (recipesApi: RecipesApi, id: string, locale: string): Promise<FetchRecipeResult> => {
    try {
      return { status: 'success', recipe: await recipesApi.findOne(id) };
    } catch (error) {
      if (error instanceof AppError && NOT_FOUND_CODES.has(error.code)) {
        return { status: 'notFound' };
      }

      return toReadFailure(error, locale);
    }
  },
);
