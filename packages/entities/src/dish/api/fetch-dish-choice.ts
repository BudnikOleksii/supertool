import 'server-only';
import { cache } from 'react';

import { DISH_SORT_BY } from '@supertool/config/src/api-limits/dish';
import { FIRST_PAGE, MAX_PAGE_SIZE } from '@supertool/config/src/api-limits/pagination';
import type {
  DishListResponseDto,
  DishResponseDto,
} from '@supertool/core/src/api-contract/types.gen';
import type { DishesApi } from '@supertool/core/src/ports/backend-api';
import { toReadFailure } from '@supertool/lib/src/i18n-navigation/to-read-failure';

export type FetchDishChoiceResult =
  | { status: 'success'; dishList: DishResponseDto[] }
  | { status: 'error' };

const SECOND_PAGE = 2;
const NO_PAGES = 0;

const readPage = async (dishesApi: DishesApi, page: number): Promise<DishListResponseDto> =>
  dishesApi.findAll({ page, limit: MAX_PAGE_SIZE, sortBy: DISH_SORT_BY.mostRecorded });

export const fetchDishChoice = cache(
  async (dishesApi: DishesApi, locale: string): Promise<FetchDishChoiceResult> => {
    try {
      const firstPage = await readPage(dishesApi, FIRST_PAGE);
      const pageCount = Math.ceil(firstPage.meta.total / MAX_PAGE_SIZE);
      const otherPageList = await Promise.all(
        Array.from({ length: Math.max(pageCount - FIRST_PAGE, NO_PAGES) }, async (_item, index) =>
          readPage(dishesApi, SECOND_PAGE + index),
        ),
      );
      const dishList = [firstPage, ...otherPageList].flatMap(({ data }) => data);

      return {
        status: 'success',
        dishList: [...new Map(dishList.map((dish) => [dish.id, dish])).values()],
      };
    } catch (error) {
      return toReadFailure(error, locale);
    }
  },
);
