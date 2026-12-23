import 'server-only';
import { cache } from 'react';

import type { TrendResponseDto } from '@supertool/core/src/api-contract/types.gen';
import type { AnalyticsApi } from '@supertool/core/src/ports/backend-api';
import { toReadFailure } from '@supertool/lib/src/i18n-navigation/to-read-failure';

export interface FetchMonthlyTrendParams {
  dateFrom: string;
  dateTo: string;
}

export type FetchMonthlyTrendResult =
  | { status: 'success'; trend: TrendResponseDto }
  | { status: 'error' };

export const fetchMonthlyTrend = cache(
  async (
    analyticsApi: AnalyticsApi,
    params: FetchMonthlyTrendParams,
    locale: string,
  ): Promise<FetchMonthlyTrendResult> => {
    try {
      const trend = await analyticsApi.getMonthlyTrend({
        dateFrom: params.dateFrom,
        dateTo: params.dateTo,
      });

      return { status: 'success', trend };
    } catch (error) {
      return toReadFailure(error, locale);
    }
  },
);
