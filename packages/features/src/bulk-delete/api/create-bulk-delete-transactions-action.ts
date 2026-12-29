import 'server-only';
import { revalidatePath } from 'next/cache';

import { getTransactionsByCategoryDetailPath, ROUTES } from '@supertool/config/src/routes/routes';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';

import type { BulkDeleteResult, BulkDeleteView } from '../model/bulk-delete-result';

import { checkIsWithinCap } from '../model/check-is-within-cap';

const NO_DELETIONS = 0;

export interface BulkDeleteTransactionsInput {
  idList: string[];
  view: BulkDeleteView;
}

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
