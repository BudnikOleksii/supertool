import { FIRST_PAGE } from '@supertool/config/src/api-limits/pagination';
import { PAGE_SEARCH_PARAM } from '@supertool/entities/src/transaction/model/search-params';

import type { RecurringTransactionsSearchParams } from './parse-recurring-transactions-search-params';

import { STATUS_SEARCH_PARAM } from './search-params';

export const buildRecurringListQuery = ({
  status,
  page,
}: RecurringTransactionsSearchParams): Record<string, string> => ({
  ...(status === undefined ? {} : { [STATUS_SEARCH_PARAM]: status }),
  ...(page > FIRST_PAGE ? { [PAGE_SEARCH_PARAM]: String(page) } : {}),
});
