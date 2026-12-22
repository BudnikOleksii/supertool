import { cache } from 'react';

import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
import { resolveReadFailure } from '@supertool/app-shell/src/guards/resolve-read-failure';
import type { TopCategoriesResponseDto } from '@supertool/core/src/api-contract/types.gen';

export interface FetchTopCategoriesParams {
  dateFrom: string;
  dateTo: string;
  limit: number;
}

export type FetchTopCategoriesResult =
  | { status: 'success'; topCategories: TopCategoriesResponseDto }
  | { status: 'error' };

export const fetchTopCategories = cache(
  async (params: FetchTopCategoriesParams): Promise<FetchTopCategoriesResult> => {
    try {
      const { backendApi } = await getServerPorts();
      const topCategories = await backendApi.analytics.getTopCategories({
        dateFrom: params.dateFrom,
        dateTo: params.dateTo,
        limit: params.limit,
      });

      return { status: 'success', topCategories };
    } catch (error) {
      return resolveReadFailure(error);
    }
  },
);
