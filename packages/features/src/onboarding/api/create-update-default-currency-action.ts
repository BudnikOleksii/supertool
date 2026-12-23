import 'server-only';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { CURRENCY_CODE_LIST } from '@supertool/config/src/api-limits/currency';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';

const defaultCurrencySchema = z.enum(CURRENCY_CODE_LIST);

export const createUpdateDefaultCurrencyAction =
  ({ backendApi }: Pick<ServerPorts, 'backendApi'>) =>
  async (defaultCurrency: string): Promise<ActionState> => {
    const parsed = defaultCurrencySchema.safeParse(defaultCurrency);

    if (!parsed.success) {
      return { status: 'error', code: ErrorCode.ValidationError };
    }

    try {
      await backendApi.users.updateMe({ defaultCurrency: parsed.data });
    } catch (error) {
      return toActionState(error);
    }

    revalidatePath(ROUTES.home, 'layout');

    return { status: 'success' };
  };

export type UpdateDefaultCurrencyAction = ReturnType<typeof createUpdateDefaultCurrencyAction>;
