import { cache } from 'react';

import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
import { resolveReadFailure } from '@supertool/app-shell/src/guards/resolve-read-failure';
import type { CategoryBreakdownResponseDto } from '@supertool/core/src/api-contract/types.gen';

export interface FetchCategoryBreakdownParams {
  dateFrom: string;
  dateTo: string;
}

export type FetchCategoryBreakdownResult =
  | { status: 'success'; breakdown: CategoryBreakdownResponseDto }
  | { status: 'error' };

export const fetchCategoryBreakdown = cache(
  async (params: FetchCategoryBreakdownParams): Promise<FetchCategoryBreakdownResult> => {
    try {
      const { backendApi } = await getServerPorts();
      const breakdown = await backendApi.analytics.getCategoryBreakdown({
        dateFrom: params.dateFrom,
        dateTo: params.dateTo,
      });

      return { status: 'success', breakdown };
    } catch (error) {
      return resolveReadFailure(error);
    }
  },
);
