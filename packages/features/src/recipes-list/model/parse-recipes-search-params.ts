import { RECIPE_SEARCH_MAX_LENGTH } from '@supertool/config/src/api-limits/recipe';
import type { ListPlace } from '@supertool/entities/src/transaction/model/list-place';
import { parseListPlace } from '@supertool/entities/src/transaction/model/list-place';

export type RecipeListPlace = ListPlace;

export const parseRecipesSearchParams = (
  searchParams: Record<string, string | string[] | undefined>,
): RecipeListPlace => parseListPlace(searchParams, RECIPE_SEARCH_MAX_LENGTH);
