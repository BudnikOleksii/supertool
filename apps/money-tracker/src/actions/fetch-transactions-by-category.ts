import { cache } from 'react';

import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
import { resolveReadFailure } from '@supertool/app-shell/src/guards/resolve-read-failure';
import type { ByCategoryResponseDto } from '@supertool/core/src/api-contract/types.gen';

export interface FetchTransactionsByCategoryParams {
  dateFrom: string;
  dateTo: string;
}

export type FetchTransactionsByCategoryResult =
  | { status: 'success'; byCategory: ByCategoryResponseDto }
  | { status: 'error' };

export const fetchTransactionsByCategory = cache(
  async (params: FetchTransactionsByCategoryParams): Promise<FetchTransactionsByCategoryResult> => {
    try {
      const { backendApi } = await getServerPorts();
      const byCategory = await backendApi.analytics.getByCategory({
        dateFrom: params.dateFrom,
        dateTo: params.dateTo,
      });

      return { status: 'success', byCategory };
    } catch (error) {
      return resolveReadFailure(error);
    }
  },
);
