import 'server-only';
import { cache } from 'react';

import type { DailySpendingResponseDto } from '@supertool/core/src/api-contract/types.gen';
import type { AnalyticsApi } from '@supertool/core/src/ports/backend-api';
import { toReadFailure } from '@supertool/lib/src/i18n-navigation/to-read-failure';

export interface FetchDailySpendingParams {
  dateFrom: string;
  dateTo: string;
}

export type FetchDailySpendingResult =
  | { status: 'success'; dailySpending: DailySpendingResponseDto }
  | { status: 'error' };

export const fetchDailySpending = cache(
  async (
    analyticsApi: AnalyticsApi,
    params: FetchDailySpendingParams,
    locale: string,
  ): Promise<FetchDailySpendingResult> => {
    try {
      const dailySpending = await analyticsApi.getDailySpending({
        dateFrom: params.dateFrom,
        dateTo: params.dateTo,
      });

      return { status: 'success', dailySpending };
    } catch (error) {
      return toReadFailure(error, locale);
    }
  },
);
