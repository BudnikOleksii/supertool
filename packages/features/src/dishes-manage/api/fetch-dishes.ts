import 'server-only';
import { cache } from 'react';

import type { DishListResponseDto } from '@supertool/core/src/api-contract/types.gen';
import type { DishesApi } from '@supertool/core/src/ports/backend-api';
import { toReadFailure } from '@supertool/lib/src/i18n-navigation/to-read-failure';

export interface FetchDishesParams {
  search: string | undefined;
  page: number;
  limit: number;
}

export type FetchDishesResult =
  | { status: 'success'; dishes: DishListResponseDto }
  | { status: 'error' };

export const fetchDishes = cache(
  async (
    dishesApi: DishesApi,
    { search, page, limit }: FetchDishesParams,
    locale: string,
  ): Promise<FetchDishesResult> => {
    try {
      const dishes = await dishesApi.findAll({
        page,
        limit,
        ...(search === undefined ? {} : { search }),
      });

      return { status: 'success', dishes };
    } catch (error) {
      return toReadFailure(error, locale);
    }
  },
);
