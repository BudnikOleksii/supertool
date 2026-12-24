import 'server-only';
import { cache } from 'react';

import type { TopCategoriesResponseDto } from '@supertool/core/src/api-contract/types.gen';
import type { AnalyticsApi } from '@supertool/core/src/ports/backend-api';
import { toReadFailure } from '@supertool/lib/src/i18n-navigation/to-read-failure';

export interface FetchTopCategoriesParams {
  dateFrom: string;
  dateTo: string;
  limit: number;
}

export type FetchTopCategoriesResult =
  | { status: 'success'; topCategories: TopCategoriesResponseDto }
  | { status: 'error' };

export const fetchTopCategories = cache(
  async (
    analyticsApi: AnalyticsApi,
    params: FetchTopCategoriesParams,
    locale: string,
  ): Promise<FetchTopCategoriesResult> => {
    try {
      const topCategories = await analyticsApi.getTopCategories({
        dateFrom: params.dateFrom,
        dateTo: params.dateTo,
        limit: params.limit,
      });

      return { status: 'success', topCategories };
    } catch (error) {
      return toReadFailure(error, locale);
    }
  },
);
