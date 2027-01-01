import { buildPeriodQuery } from '@supertool/entities/src/period/model/list-period';
import { buildTransactionsRedirectQuery } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';

import type { TransactionsSearchParams } from './parse-transactions-search-params';

export const buildListQuery = ({
  period,
  isAllMonths,
  page,
  ...view
}: TransactionsSearchParams): Record<string, string> => ({
  ...buildPeriodQuery({ period, isAllMonths }),
  ...buildTransactionsRedirectQuery(page, view),
});
