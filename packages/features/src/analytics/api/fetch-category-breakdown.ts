import 'server-only';
import { cache } from 'react';

import type { CategoryBreakdownResponseDto } from '@supertool/core/src/api-contract/types.gen';
import type { AnalyticsApi } from '@supertool/core/src/ports/backend-api';
import { toReadFailure } from '@supertool/lib/src/i18n-navigation/to-read-failure';

export interface FetchCategoryBreakdownParams {
  dateFrom: string;
  dateTo: string;
}

export type FetchCategoryBreakdownResult =
  | { status: 'success'; breakdown: CategoryBreakdownResponseDto }
  | { status: 'error' };

export const fetchCategoryBreakdown = cache(
  async (
    analyticsApi: AnalyticsApi,
    params: FetchCategoryBreakdownParams,
    locale: string,
  ): Promise<FetchCategoryBreakdownResult> => {
    try {
      const breakdown = await analyticsApi.getCategoryBreakdown({
        dateFrom: params.dateFrom,
        dateTo: params.dateTo,
      });

      return { status: 'success', breakdown };
    } catch (error) {
      return toReadFailure(error, locale);
    }
  },
);
