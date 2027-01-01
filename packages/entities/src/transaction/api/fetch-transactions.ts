import 'server-only';
import { cache } from 'react';

import type {
  SortOrder,
  TransactionListResponseDto,
  TransactionSortBy,
  TransactionType,
} from '@supertool/core/src/api-contract/types.gen';
import type { TransactionListQuery, TransactionsApi } from '@supertool/core/src/ports/backend-api';
import { toReadFailure } from '@supertool/lib/src/i18n-navigation/to-read-failure';

export interface FetchTransactionsParams {
  dateFrom?: string | undefined;
  dateTo?: string | undefined;
  page: number;
  limit: number;
  type?: TransactionType | undefined;
  categoryId?: string | undefined;
  search?: string | undefined;
  sortBy?: TransactionSortBy | undefined;
  sortOrder?: SortOrder | undefined;
}

export type FetchTransactionsResult =
  | { status: 'success'; transactions: TransactionListResponseDto }
  | { status: 'error' };

const buildTransactionListQuery = (params: FetchTransactionsParams): TransactionListQuery => ({
  page: params.page,
  limit: params.limit,
  ...(params.dateFrom === undefined ? {} : { dateFrom: params.dateFrom }),
  ...(params.dateTo === undefined ? {} : { dateTo: params.dateTo }),
  ...(params.type === undefined ? {} : { type: params.type }),
  ...(params.categoryId === undefined ? {} : { categoryId: params.categoryId }),
  ...(params.search === undefined ? {} : { search: params.search }),
  ...(params.sortBy === undefined ? {} : { sortBy: params.sortBy }),
  ...(params.sortOrder === undefined ? {} : { sortOrder: params.sortOrder }),
});

export const fetchTransactions = cache(
  async (
    transactionsApi: TransactionsApi,
    params: FetchTransactionsParams,
    locale: string,
  ): Promise<FetchTransactionsResult> => {
    try {
      const transactions = await transactionsApi.findAll(buildTransactionListQuery(params));

      return { status: 'success', transactions };
    } catch (error) {
      return toReadFailure(error, locale);
    }
  },
);
