import { cache } from 'react';

import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
import type { DailySpendingResponseDto } from '@supertool/core/src/api-contract/types.gen';

import { resolveReadFailure } from '../utils/resolve-read-failure';

export interface FetchDailySpendingParams {
  dateFrom: string;
  dateTo: string;
}

export type FetchDailySpendingResult =
  | { status: 'success'; dailySpending: DailySpendingResponseDto }
  | { status: 'error' };

export const fetchDailySpending = cache(
  async (params: FetchDailySpendingParams): Promise<FetchDailySpendingResult> => {
    try {
      const { backendApi } = await getServerPorts();
      const dailySpending = await backendApi.analytics.getDailySpending({
        dateFrom: params.dateFrom,
        dateTo: params.dateTo,
      });

      return { status: 'success', dailySpending };
    } catch (error) {
      return resolveReadFailure(error);
    }
  },
);
