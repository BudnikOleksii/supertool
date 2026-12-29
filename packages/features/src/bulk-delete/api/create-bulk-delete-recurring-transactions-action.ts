import 'server-only';
import { ROUTES } from '@supertool/config/src/routes/routes';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { findNearestRecurringTransactionPage } from '@supertool/entities/src/recurring-transaction/api/find-nearest-recurring-transaction-page';

import type { BulkDeleteResult, RecurringBulkDeleteView } from '../model/bulk-delete-result';

import { runBulkDelete } from './run-bulk-delete/run-bulk-delete';

export interface BulkDeleteRecurringTransactionsInput {
  idList: string[];
  view: RecurringBulkDeleteView;
}

export const createBulkDeleteRecurringTransactionsAction =
  ({ backendApi: { recurringTransactions } }: Pick<ServerPorts, 'backendApi'>) =>
  async ({ idList, view }: BulkDeleteRecurringTransactionsInput): Promise<BulkDeleteResult> =>
    runBulkDelete({
      idList,
      currentPage: view.page,
      shownPathList: [ROUTES.transactionsRecurring, ROUTES.transactions],
      requestDelete: recurringTransactions.bulkDelete,
      findNearestPage: () =>
        findNearestRecurringTransactionPage({
          recurringTransactionsApi: recurringTransactions,
          ...view,
        }),
    });

export type BulkDeleteRecurringTransactionsAction = ReturnType<
  typeof createBulkDeleteRecurringTransactionsAction
>;
