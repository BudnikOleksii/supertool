import { PERIOD_SEARCH_PARAM } from '@supertool/entities/src/period/model/search-params';
import { buildTransactionsRedirectQuery } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';

import type { TransactionsSearchParams } from './parse-transactions-search-params';

export const buildListQuery = ({
  period,
  page,
  ...view
}: TransactionsSearchParams): Record<string, string> => ({
  [PERIOD_SEARCH_PARAM]: period,
  ...buildTransactionsRedirectQuery(page, view),
});
