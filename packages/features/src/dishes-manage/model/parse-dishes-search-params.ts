import { DISH_SEARCH_MAX_LENGTH } from '@supertool/config/src/api-limits/dish';
import { normalizeSearchParam } from '@supertool/core/src/primitives/search-params/normalize-search-param';
import { parsePageParam } from '@supertool/entities/src/transaction/model/parse-page-param';
import {
  PAGE_SEARCH_PARAM,
  SEARCH_SEARCH_PARAM,
} from '@supertool/entities/src/transaction/model/search-params';

const SEARCH_CLAMP_START = 0;

type RawSearchParams = Record<string, string | string[] | undefined>;

export interface DishListPlace {
  search: string | undefined;
  page: number;
}

const parseSearch = (value: string | undefined): string | undefined =>
  value?.trim().slice(SEARCH_CLAMP_START, DISH_SEARCH_MAX_LENGTH) || undefined;

export const parseDishesSearchParams = (searchParams: RawSearchParams): DishListPlace => ({
  search: parseSearch(normalizeSearchParam(searchParams[SEARCH_SEARCH_PARAM])),
  page: parsePageParam(normalizeSearchParam(searchParams[PAGE_SEARCH_PARAM])),
});
