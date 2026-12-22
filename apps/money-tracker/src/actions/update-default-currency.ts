'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { z } from 'zod';

import { CURRENCY_CODE_LIST } from '@supertool/config/src/api-limits/currency';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { createServerApiClient } from '@supertool/next-shared/src/client/create-server-api-client';
import type { ActionState } from '@supertool/next-shared/src/types/action-state';
import { UsersApiService } from '@supertool/shared/generated/sdk.gen';

const defaultCurrencySchema = z.enum(CURRENCY_CODE_LIST);

export const updateDefaultCurrency = async (defaultCurrency: string): Promise<ActionState> => {
  const parsed = defaultCurrencySchema.safeParse(defaultCurrency);

  if (!parsed.success) {
    return { status: 'error', code: ErrorCode.ValidationError };
  }

  const cookieStore = await cookies();
  const { data, error } = await UsersApiService.usersUpdateMe({
    client: createServerApiClient({ cookieHeader: cookieStore.toString() }),
    body: { defaultCurrency: parsed.data },
  });

  if (error || !data) {
    return { status: 'error', code: error?.code ?? UNKNOWN_ERROR_CODE, message: error?.message };
  }

  revalidatePath(ROUTES.home, 'layout');

  return { status: 'success' };
};
