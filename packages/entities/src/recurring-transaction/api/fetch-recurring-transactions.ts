import 'server-only';
import { cache } from 'react';

import type {
  RecurringTransactionListResponseDto,
  RecurringTransactionStatus,
} from '@supertool/core/src/api-contract/types.gen';
import type { RecurringTransactionsApi } from '@supertool/core/src/ports/backend-api';
import { toReadFailure } from '@supertool/lib/src/i18n-navigation/to-read-failure';

export interface FetchRecurringTransactionsParams {
  page: number;
  limit: number;
  status?: RecurringTransactionStatus | undefined;
}

export type FetchRecurringTransactionsResult =
  | { status: 'success'; recurringTransactions: RecurringTransactionListResponseDto }
  | { status: 'error' };

export const fetchRecurringTransactions = cache(
  async (
    recurringTransactionsApi: RecurringTransactionsApi,
    { page, limit, status }: FetchRecurringTransactionsParams,
    locale: string,
  ): Promise<FetchRecurringTransactionsResult> => {
    try {
      const recurringTransactions = await recurringTransactionsApi.findAll({
        page,
        limit,
        ...(status === undefined ? {} : { status }),
      });

      return { status: 'success', recurringTransactions };
    } catch (error) {
      return toReadFailure(error, locale);
    }
  },
);
