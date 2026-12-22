import { cache } from 'react';

import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
import { resolveReadFailure } from '@supertool/app-shell/src/guards/resolve-read-failure';
import type { MonthlySummaryResponseDto } from '@supertool/core/src/api-contract/types.gen';

export interface FetchMonthlySummaryParams {
  dateFrom: string;
  dateTo: string;
}

export type FetchMonthlySummaryResult =
  | { status: 'success'; summary: MonthlySummaryResponseDto }
  | { status: 'error' };

export const fetchMonthlySummary = cache(
  async (params: FetchMonthlySummaryParams): Promise<FetchMonthlySummaryResult> => {
    try {
      const { backendApi } = await getServerPorts();
      const summary = await backendApi.analytics.getMonthlySummary({
        dateFrom: params.dateFrom,
        dateTo: params.dateTo,
      });

      return { status: 'success', summary };
    } catch (error) {
      return resolveReadFailure(error);
    }
  },
);
