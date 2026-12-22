'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';

import { ROUTES } from '@supertool/config/src/routes/routes';
import type { DefaultCategoriesResponseDto } from '@supertool/core/src/api-contract/types.gen';
import type { UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { UNKNOWN_ERROR_CODE as UNKNOWN } from '@supertool/core/src/app-error/app-error';
import type { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { createServerApiClient } from '@supertool/next-shared/src/client/create-server-api-client';
import { TransactionCategoriesApiService } from '@supertool/shared/generated/sdk.gen';

export type AssignDefaultCategoriesState =
  | { status: 'success'; result: DefaultCategoriesResponseDto }
  | { status: 'error'; code: ErrorCode | typeof UNKNOWN_ERROR_CODE; message?: string };

export const assignDefaultCategories = async (): Promise<AssignDefaultCategoriesState> => {
  const cookieStore = await cookies();
  const { data, error } = await TransactionCategoriesApiService.transactionCategoriesCreateDefaults(
    {
      client: createServerApiClient({ cookieHeader: cookieStore.toString() }),
    },
  );

  if (error || !data) {
    return { status: 'error', code: error?.code ?? UNKNOWN, message: error?.message };
  }

  revalidatePath(ROUTES.categories);

  return { status: 'success', result: data };
};
