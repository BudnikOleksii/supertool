import { FIRST_PAGE } from '@supertool/config/src/api-limits/pagination';
import { normalizeSearchParam } from '@supertool/core/src/primitives/search-params/normalize-search-param';
import { parsePageParam } from '@supertool/entities/src/transaction/model/parse-page-param';
import { PAGE_SEARCH_PARAM } from '@supertool/entities/src/transaction/model/search-params';

type RawSearchParams = Record<string, string | string[] | undefined>;

export interface RecipeListPlace {
  page: number;
}

export const parseRecipesSearchParams = (searchParams: RawSearchParams): RecipeListPlace => ({
  page: parsePageParam(normalizeSearchParam(searchParams[PAGE_SEARCH_PARAM])),
});

export const buildRecipeListQuery = ({ page }: RecipeListPlace): Record<string, string> =>
  page > FIRST_PAGE ? { [PAGE_SEARCH_PARAM]: String(page) } : {};
