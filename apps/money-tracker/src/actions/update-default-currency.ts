'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { createServerPorts } from '@supertool/app-shell/src/composition/create-server-ports';
import { CURRENCY_CODE_LIST } from '@supertool/config/src/api-limits/currency';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';

const defaultCurrencySchema = z.enum(CURRENCY_CODE_LIST);

export const updateDefaultCurrency = async (defaultCurrency: string): Promise<ActionState> => {
  const parsed = defaultCurrencySchema.safeParse(defaultCurrency);

  if (!parsed.success) {
    return { status: 'error', code: ErrorCode.ValidationError };
  }

  try {
    const { backendApi } = await createServerPorts();

    await backendApi.users.updateMe({ defaultCurrency: parsed.data });
  } catch (error) {
    return toActionState(error);
  }

  revalidatePath(ROUTES.home, 'layout');

  return { status: 'success' };
};
