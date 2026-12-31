import { FIRST_PAGE } from '@supertool/config/src/api-limits/pagination';
import {
  PAGE_SEARCH_PARAM,
  SEARCH_SEARCH_PARAM,
} from '@supertool/entities/src/transaction/model/search-params';

import type { DishListPlace } from './parse-dishes-search-params';

export const buildDishListQuery = ({ search, page }: DishListPlace): Record<string, string> => ({
  ...(search === undefined ? {} : { [SEARCH_SEARCH_PARAM]: search }),
  ...(page > FIRST_PAGE ? { [PAGE_SEARCH_PARAM]: String(page) } : {}),
});
