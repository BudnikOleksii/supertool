import { cache } from 'react';

import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
import { resolveReadFailure } from '@supertool/app-shell/src/guards/resolve-read-failure';
import { FIRST_PAGE } from '@supertool/config/src/api-limits/pagination';
import type { TransactionListQuery } from '@supertool/core/src/ports/backend-api';

const LATEST_TRANSACTION_QUERY: TransactionListQuery = {
  page: FIRST_PAGE,
  limit: 1,
  sortBy: 'date',
  sortOrder: 'desc',
};
const FIRST_TRANSACTION_INDEX = 0;

export const fetchLatestTransactionDate = cache(async (): Promise<string | null> => {
  try {
    const { backendApi } = await getServerPorts();
    const { data } = await backendApi.transactions.findAll(LATEST_TRANSACTION_QUERY);

    return data[FIRST_TRANSACTION_INDEX]?.date ?? null;
  } catch (error) {
    await resolveReadFailure(error);

    return null;
  }
});
