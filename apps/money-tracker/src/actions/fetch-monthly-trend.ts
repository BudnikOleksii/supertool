import { cache } from 'react';

import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
import { resolveReadFailure } from '@supertool/app-shell/src/guards/resolve-read-failure';
import type { TrendResponseDto } from '@supertool/core/src/api-contract/types.gen';

export interface FetchMonthlyTrendParams {
  dateFrom: string;
  dateTo: string;
}

export type FetchMonthlyTrendResult =
  | { status: 'success'; trend: TrendResponseDto }
  | { status: 'error' };

export const fetchMonthlyTrend = cache(
  async (params: FetchMonthlyTrendParams): Promise<FetchMonthlyTrendResult> => {
    try {
      const { backendApi } = await getServerPorts();
      const trend = await backendApi.analytics.getMonthlyTrend({
        dateFrom: params.dateFrom,
        dateTo: params.dateTo,
      });

      return { status: 'success', trend };
    } catch (error) {
      return resolveReadFailure(error);
    }
  },
);
