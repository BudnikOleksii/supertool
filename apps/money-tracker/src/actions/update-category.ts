'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';

import { ROUTES } from '@supertool/config/src/routes/routes';
import { UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { createServerApiClient } from '@supertool/next-shared/src/client/create-server-api-client';
import type { ActionState } from '@supertool/next-shared/src/types/action-state';
import { TransactionCategoriesApiService } from '@supertool/shared/generated/sdk.gen';

import type { CategoryFormValues } from '../app/[locale]/categories/constants/category-form-schema';

import { categoryFormSchema } from '../app/[locale]/categories/constants/category-form-schema';

const normalizeParentId = (value: string | null | undefined): string | null => {
  if (value === undefined || value === null || value === '') {
    return null;
  }

  return value;
};

export const updateCategory = async (
  id: string,
  values: CategoryFormValues,
): Promise<ActionState> => {
  const parsed = categoryFormSchema.safeParse(values);

  if (!parsed.success) {
    return { status: 'error', code: ErrorCode.ValidationError };
  }

  const cookieStore = await cookies();
  const cookieHeader = cookieStore.toString();

  const { data, error } = await TransactionCategoriesApiService.transactionCategoriesUpdate({
    client: createServerApiClient({ cookieHeader }),
    path: { id },
    body: {
      name: parsed.data.name,
      parentId: normalizeParentId(parsed.data.parentId),
    },
  });

  if (error || !data) {
    return { status: 'error', code: error?.code ?? UNKNOWN_ERROR_CODE, message: error?.message };
  }

  revalidatePath(ROUTES.categories);

  return { status: 'success' };
};
