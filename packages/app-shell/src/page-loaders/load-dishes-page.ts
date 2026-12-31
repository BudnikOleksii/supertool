import 'server-only';
import type { DishesApi } from '@supertool/core/src/ports/backend-api';
import type { DishListPlace } from '@supertool/features/src/dishes-manage/model/parse-dishes-search-params';
import { parseDishesSearchParams } from '@supertool/features/src/dishes-manage/model/parse-dishes-search-params';

import type { PageSearchParams } from './page-search-params';

import { getServerPorts } from '../composition/get-server-ports';
import { requireProfile } from '../guards/require-profile';

interface LoadDishesPageParams {
  locale: string;
  searchParams: PageSearchParams;
}

export interface DishesPageData {
  dishesApi: DishesApi;
  place: DishListPlace;
}

export const loadDishesPage = async ({
  locale,
  searchParams,
}: LoadDishesPageParams): Promise<DishesPageData> => {
  const { backendApi } = await getServerPorts();

  await requireProfile({ backendApi, locale });

  return { dishesApi: backendApi.dishes, place: parseDishesSearchParams(searchParams) };
};
