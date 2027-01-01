import 'server-only';
import { getTransactionsByCategoryDetailPath, ROUTES } from '@supertool/config/src/routes/routes';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { getListDateRange } from '@supertool/entities/src/period/model/list-period';
import { getMonthDateRange, parsePeriod } from '@supertool/entities/src/period/model/period';
import type { FindNearestTransactionPageParams } from '@supertool/entities/src/transaction/api/find-nearest-transaction-page';
import { findNearestTransactionPage } from '@supertool/entities/src/transaction/api/find-nearest-transaction-page';

import type { BulkDeleteResult, BulkDeleteView } from '../model/bulk-delete-result';

import { runBulkDelete } from './run-bulk-delete/run-bulk-delete';

export interface BulkDeleteTransactionsInput {
  idList: string[];
  view: BulkDeleteView;
}

const getShownPath = (view: BulkDeleteView): string =>
  view.kind === 'byCategory'
    ? getTransactionsByCategoryDetailPath(view.categoryId)
    : ROUTES.transactions;

type CountedRows = Omit<FindNearestTransactionPageParams, 'transactionsApi'>;

const getCountedRows = (view: BulkDeleteView): CountedRows => {
  if (view.kind === 'byCategory') {
    const { kind: _kind, period, ...place } = view;

    return { ...getMonthDateRange(parsePeriod(period)), ...place };
  }

  const { kind: _kind, period, isAllMonths, ...place } = view;

  return { ...getListDateRange({ period, isAllMonths }), ...place };
};

export const createBulkDeleteTransactionsAction =
  ({ backendApi: { transactions } }: Pick<ServerPorts, 'backendApi'>) =>
  async ({ idList, view }: BulkDeleteTransactionsInput): Promise<BulkDeleteResult> =>
    runBulkDelete({
      idList,
      currentPage: view.page,
      shownPathList: [getShownPath(view)],
      requestDelete: transactions.bulkDelete,
      findNearestPage: () =>
        findNearestTransactionPage({
          transactionsApi: transactions,
          ...getCountedRows(view),
        }),
    });

export type BulkDeleteTransactionsAction = ReturnType<typeof createBulkDeleteTransactionsAction>;
