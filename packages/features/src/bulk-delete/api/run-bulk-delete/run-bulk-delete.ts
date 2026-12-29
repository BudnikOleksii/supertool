import 'server-only';
import { revalidatePath } from 'next/cache';

import type { BulkDeleteResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';

import type { BulkDeleteResult } from '../../model/bulk-delete-result';

import { checkIsWithinCap } from '../../model/check-is-within-cap';

const NO_DELETIONS = 0;

interface RunBulkDeleteParams {
  idList: string[];
  currentPage: number;
  shownPathList: string[];
  requestDelete: (body: { idList: string[] }) => Promise<BulkDeleteResponseDto>;
  findNearestPage: () => Promise<number>;
}

const requestBulkDelete = async ({
  idList,
  currentPage,
  requestDelete,
}: RunBulkDeleteParams): Promise<BulkDeleteResult> => {
  try {
    const { deletedCount, failedList } = await requestDelete({ idList });

    return { status: 'success', deletedCount, failedList, page: currentPage };
  } catch (error) {
    return toActionState(error);
  }
};

const refreshShownPage = async ({
  currentPage,
  shownPathList,
  findNearestPage,
}: RunBulkDeleteParams): Promise<number> => {
  const page = await findNearestPage();

  if (page === currentPage) {
    shownPathList.forEach((path) => {
      revalidatePath(path);
    });
  }

  return page;
};

export const runBulkDelete = async (params: RunBulkDeleteParams): Promise<BulkDeleteResult> => {
  if (!checkIsWithinCap(params.idList)) {
    return { status: 'error', code: ErrorCode.ValidationError };
  }

  const result = await requestBulkDelete(params);

  if (result.status === 'error' || result.deletedCount === NO_DELETIONS) {
    return result;
  }

  return { ...result, page: await refreshShownPage(params) };
};
