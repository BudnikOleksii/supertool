import 'server-only';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { LOCALE_CODE_LIST } from '@supertool/config/src/i18n/locales';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';

const localeSchema = z.enum(LOCALE_CODE_LIST);

export const createUpdateLocaleAction =
  ({ backendApi }: Pick<ServerPorts, 'backendApi'>) =>
  async (locale: string): Promise<ActionState> => {
    const parsed = localeSchema.safeParse(locale);

    if (!parsed.success) {
      return { status: 'error', code: ErrorCode.ValidationError };
    }

    try {
      await backendApi.users.updateMe({ locale: parsed.data });
    } catch (error) {
      return toActionState(error);
    }

    revalidatePath(ROUTES.home, 'layout');

    return { status: 'success' };
  };

export type UpdateLocaleAction = ReturnType<typeof createUpdateLocaleAction>;
