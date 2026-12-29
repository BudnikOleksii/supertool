import 'server-only';
import { revalidatePath } from 'next/cache';

import { ROUTES } from '@supertool/config/src/routes/routes';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { RecurringTransactionsApi } from '@supertool/core/src/ports/backend-api';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { findNearestRecurringTransactionPage } from '@supertool/entities/src/recurring-transaction/api/find-nearest-recurring-transaction-page';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';

import type {
  BulkDeleteResult,
  RecurringBulkDeleteResult,
  RecurringBulkDeleteView,
} from '../model/bulk-delete-result';

import { checkIsWithinCap } from '../model/check-is-within-cap';

const NO_DELETIONS = 0;

export interface BulkDeleteRecurringTransactionsInput {
  idList: string[];
  view: RecurringBulkDeleteView;
}

const requestBulkDelete = async (
  recurringTransactionsApi: RecurringTransactionsApi,
  idList: string[],
): Promise<BulkDeleteResult> => {
  try {
    const { deletedCount, failedList } = await recurringTransactionsApi.bulkDelete({ idList });

    return { status: 'success', deletedCount, failedList };
  } catch (error) {
    return toActionState(error);
  }
};

const refreshShownPage = async (
  recurringTransactionsApi: RecurringTransactionsApi,
  view: RecurringBulkDeleteView,
): Promise<number> => {
  const page = await findNearestRecurringTransactionPage({ recurringTransactionsApi, ...view });

  if (page === view.page) {
    revalidatePath(ROUTES.transactionsRecurring);
    revalidatePath(ROUTES.transactions);
  }

  return page;
};

export const createBulkDeleteRecurringTransactionsAction =
  ({ backendApi: { recurringTransactions } }: Pick<ServerPorts, 'backendApi'>) =>
  async ({
    idList,
    view,
  }: BulkDeleteRecurringTransactionsInput): Promise<RecurringBulkDeleteResult> => {
    if (!checkIsWithinCap(idList)) {
      return { status: 'error', code: ErrorCode.ValidationError };
    }

    const result = await requestBulkDelete(recurringTransactions, idList);

    if (result.status === 'error') {
      return result;
    }

    const page =
      result.deletedCount === NO_DELETIONS
        ? view.page
        : await refreshShownPage(recurringTransactions, view);

    return { ...result, page };
  };

export type BulkDeleteRecurringTransactionsAction = ReturnType<
  typeof createBulkDeleteRecurringTransactionsAction
>;
