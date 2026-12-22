import 'server-only';
import { cache } from 'react';

import { FIRST_PAGE } from '@supertool/config/src/api-limits/pagination';
import type { TransactionListQuery, TransactionsApi } from '@supertool/core/src/ports/backend-api';
import { toReadFailure } from '@supertool/lib/src/i18n-navigation/to-read-failure';

const LATEST_TRANSACTION_QUERY: TransactionListQuery = {
  page: FIRST_PAGE,
  limit: 1,
  sortBy: 'date',
  sortOrder: 'desc',
};
const FIRST_TRANSACTION_INDEX = 0;

export const fetchLatestTransactionDate = cache(
  async (transactionsApi: TransactionsApi, locale: string): Promise<string | null> => {
    try {
      const { data } = await transactionsApi.findAll(LATEST_TRANSACTION_QUERY);

      return data[FIRST_TRANSACTION_INDEX]?.date ?? null;
    } catch (error) {
      toReadFailure(error, locale);

      return null;
    }
  },
);
