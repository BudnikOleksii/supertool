'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';

import { ROUTES } from '@supertool/config/src/routes/routes';
import type { DeleteCategoryDto } from '@supertool/core/src/api-contract/types.gen';
import { UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { createServerApiClient } from '@supertool/next-shared/src/client/create-server-api-client';
import { TransactionCategoriesApiService } from '@supertool/shared/generated/sdk.gen';

export const deleteCategory = async (
  id: string,
  reassignment: DeleteCategoryDto = {},
): Promise<ActionState> => {
  const cookieStore = await cookies();
  const cookieHeader = cookieStore.toString();

  const { error } = await TransactionCategoriesApiService.transactionCategoriesRemove({
    client: createServerApiClient({ cookieHeader }),
    path: { id },
    body: reassignment,
  });

  if (error) {
    return { status: 'error', code: error?.code ?? UNKNOWN_ERROR_CODE, message: error?.message };
  }

  revalidatePath(ROUTES.categories);

  return { status: 'success' };
};
