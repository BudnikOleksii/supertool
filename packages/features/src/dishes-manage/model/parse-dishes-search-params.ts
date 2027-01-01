import { DISH_SEARCH_MAX_LENGTH } from '@supertool/config/src/api-limits/dish';
import type { ListPlace } from '@supertool/entities/src/transaction/model/list-place';
import { parseListPlace } from '@supertool/entities/src/transaction/model/list-place';

export type DishListPlace = ListPlace;

export const parseDishesSearchParams = (
  searchParams: Record<string, string | string[] | undefined>,
): DishListPlace => parseListPlace(searchParams, DISH_SEARCH_MAX_LENGTH);
