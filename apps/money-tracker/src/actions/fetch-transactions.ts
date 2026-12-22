import { cache } from 'react';

import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
import { resolveReadFailure } from '@supertool/app-shell/src/guards/resolve-read-failure';
import type {
  SortOrder,
  TransactionListResponseDto,
  TransactionSortBy,
  TransactionType,
} from '@supertool/core/src/api-contract/types.gen';
import type { TransactionListQuery } from '@supertool/core/src/ports/backend-api';

export interface FetchTransactionsParams {
  dateFrom: string;
  dateTo: string;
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
  dateFrom: params.dateFrom,
  dateTo: params.dateTo,
  page: params.page,
  limit: params.limit,
  ...(params.type === undefined ? {} : { type: params.type }),
  ...(params.categoryId === undefined ? {} : { categoryId: params.categoryId }),
  ...(params.search === undefined ? {} : { search: params.search }),
  ...(params.sortBy === undefined ? {} : { sortBy: params.sortBy }),
  ...(params.sortOrder === undefined ? {} : { sortOrder: params.sortOrder }),
});

export const fetchTransactions = cache(
  async (params: FetchTransactionsParams): Promise<FetchTransactionsResult> => {
    try {
      const { backendApi } = await getServerPorts();
      const transactions = await backendApi.transactions.findAll(buildTransactionListQuery(params));

      return { status: 'success', transactions };
    } catch (error) {
      return resolveReadFailure(error);
    }
  },
);
