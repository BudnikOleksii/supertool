'use server';

import { revalidatePath } from 'next/cache';

import { createServerPorts } from '@supertool/app-shell/src/composition/create-server-ports';
import {
  MAX_BULK_DELETE_IDS,
  MIN_BULK_DELETE_IDS,
} from '@supertool/config/src/api-limits/transaction-bulk';
import { getTransactionsByCategoryDetailPath, ROUTES } from '@supertool/config/src/routes/routes';
import type { AppErrorCode } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';

import type { BulkDeleteFailureItem, BulkDeleteView } from '../components/bulk-delete/types';

const NO_DELETIONS = 0;

export type BulkDeleteActionResult =
  | { status: 'success'; deletedCount: number; failedList: BulkDeleteFailureItem[] }
  | { status: 'error'; code: AppErrorCode; message?: string };

interface BulkDeleteTransactionsParams {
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

export const bulkDeleteTransactions = async ({
  idList,
  view,
}: BulkDeleteTransactionsParams): Promise<BulkDeleteActionResult> => {
  if (!checkIsWithinCap(idList)) {
    return { status: 'error', code: ErrorCode.ValidationError };
  }

  try {
    const { backendApi } = await createServerPorts();
    const { deletedCount, failedList } = await backendApi.transactions.bulkDelete({ idList });

    if (deletedCount > NO_DELETIONS) {
      revalidateForView(view);
    }

    return { status: 'success', deletedCount, failedList };
  } catch (error) {
    return toActionState(error);
  }
};
