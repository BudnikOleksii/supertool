import 'server-only';
import { revalidatePath } from 'next/cache';

import {
  MAX_BULK_DELETE_IDS,
  MIN_BULK_DELETE_IDS,
} from '@supertool/config/src/api-limits/transaction-bulk';
import { getTransactionsByCategoryDetailPath, ROUTES } from '@supertool/config/src/routes/routes';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';

import type { BulkDeleteResult, BulkDeleteView } from '../model/bulk-delete-result';

const NO_DELETIONS = 0;

export interface BulkDeleteTransactionsInput {
  idList: string[];
  view: BulkDeleteView;
}

const checkIsWithinCap = (idList: string[]): boolean =>
  idList.length >= MIN_BULK_DELETE_IDS && idList.length <= MAX_BULK_DELETE_IDS;

const revalidateForView = (view: BulkDeleteView): void => {
  if (view.kind === 'byCategory') {
    revalidatePath(getTransactionsByCategoryDetailPath(view.categoryId));
    return;
  }

  revalidatePath(ROUTES.transactions);
};

export const createBulkDeleteTransactionsAction =
  ({ backendApi }: Pick<ServerPorts, 'backendApi'>) =>
  async ({ idList, view }: BulkDeleteTransactionsInput): Promise<BulkDeleteResult> => {
    if (!checkIsWithinCap(idList)) {
      return { status: 'error', code: ErrorCode.ValidationError };
    }

    try {
      const { deletedCount, failedList } = await backendApi.transactions.bulkDelete({ idList });

      if (deletedCount > NO_DELETIONS) {
        revalidateForView(view);
      }

      return { status: 'success', deletedCount, failedList };
    } catch (error) {
      return toActionState(error);
    }
  };

export type BulkDeleteTransactionsAction = ReturnType<typeof createBulkDeleteTransactionsAction>;
