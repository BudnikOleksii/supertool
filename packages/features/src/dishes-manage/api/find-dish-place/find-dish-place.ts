import 'server-only';
import { DEFAULT_PAGE_SIZE, FIRST_PAGE } from '@supertool/config/src/api-limits/pagination';
import type { DishesApi } from '@supertool/core/src/ports/backend-api';

import type { DishListPlace } from '../../model/parse-dishes-search-params';

import { fetchDishes } from '../fetch-dishes';

const NEXT_PAGE_STEP = 1;

interface FindDishPlaceParams {
  dishesApi: DishesApi;
  id: string;
  place: DishListPlace;
  locale: string;
}

const searchFromPage = async (
  params: Omit<FindDishPlaceParams, 'place'>,
  { search, page }: DishListPlace,
): Promise<DishListPlace | null> => {
  const { dishesApi, id, locale } = params;
  const result = await fetchDishes(dishesApi, { search, page, limit: DEFAULT_PAGE_SIZE }, locale);

  if (result.status === 'error') {
    return null;
  }

  const { data, meta } = result.dishes;

  if (data.some((dish) => dish.id === id)) {
    return { search, page };
  }

  return page * DEFAULT_PAGE_SIZE < meta.total
    ? searchFromPage(params, { search, page: page + NEXT_PAGE_STEP })
    : null;
};

export const findDishPlace = async ({
  place,
  ...params
}: FindDishPlaceParams): Promise<DishListPlace> => {
  const { search } = place;
  const foundPlace = await searchFromPage(params, { search, page: FIRST_PAGE });

  if (foundPlace !== null) {
    return foundPlace;
  }

  if (search === undefined) {
    return place;
  }

  return (await searchFromPage(params, { search: undefined, page: FIRST_PAGE })) ?? place;
};
