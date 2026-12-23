import 'server-only';
import { cache } from 'react';

import type { MonthlySummaryResponseDto } from '@supertool/core/src/api-contract/types.gen';
import type { AnalyticsApi } from '@supertool/core/src/ports/backend-api';
import { toReadFailure } from '@supertool/lib/src/i18n-navigation/to-read-failure';

export interface FetchMonthlySummaryParams {
  dateFrom: string;
  dateTo: string;
}

export type FetchMonthlySummaryResult =
  | { status: 'success'; summary: MonthlySummaryResponseDto }
  | { status: 'error' };

export const fetchMonthlySummary = cache(
  async (
    analyticsApi: AnalyticsApi,
    params: FetchMonthlySummaryParams,
    locale: string,
  ): Promise<FetchMonthlySummaryResult> => {
    try {
      const summary = await analyticsApi.getMonthlySummary({
        dateFrom: params.dateFrom,
        dateTo: params.dateTo,
      });

      return { status: 'success', summary };
    } catch (error) {
      return toReadFailure(error, locale);
    }
  },
);
