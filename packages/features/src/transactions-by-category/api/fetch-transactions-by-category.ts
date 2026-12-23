import 'server-only';
import { cache } from 'react';

import type { ByCategoryResponseDto } from '@supertool/core/src/api-contract/types.gen';
import type { AnalyticsApi } from '@supertool/core/src/ports/backend-api';
import { toReadFailure } from '@supertool/lib/src/i18n-navigation/to-read-failure';

export interface FetchTransactionsByCategoryParams {
  dateFrom: string;
  dateTo: string;
}

export type FetchTransactionsByCategoryResult =
  | { status: 'success'; byCategory: ByCategoryResponseDto }
  | { status: 'error' };

export const fetchTransactionsByCategory = cache(
  async (
    analyticsApi: AnalyticsApi,
    params: FetchTransactionsByCategoryParams,
    locale: string,
  ): Promise<FetchTransactionsByCategoryResult> => {
    try {
      const byCategory = await analyticsApi.getByCategory({
        dateFrom: params.dateFrom,
        dateTo: params.dateTo,
      });

      return { status: 'success', byCategory };
    } catch (error) {
      return toReadFailure(error, locale);
    }
  },
);
