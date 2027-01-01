import type { ListPeriodFromAddress } from '@supertool/entities/src/period/model/list-period';
import { buildPeriodQuery } from '@supertool/entities/src/period/model/list-period';
import { getPeriodFromDate } from '@supertool/entities/src/period/model/period';
import type { TransactionViewParams } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';
import { buildTransactionsRedirectQuery } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';

interface SavedTransactionPlace {
  date: string;
  listPeriod: ListPeriodFromAddress;
  view: TransactionViewParams;
  page: number;
}

export const buildSavedTransactionQuery = ({
  date,
  listPeriod,
  view,
  page,
}: SavedTransactionPlace): Record<string, string> => ({
  ...buildPeriodQuery(
    listPeriod.isAllMonths ? listPeriod : { period: getPeriodFromDate(date), isAllMonths: false },
  ),
  ...buildTransactionsRedirectQuery(page, view),
});
