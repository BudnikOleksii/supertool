import 'server-only';
import { revalidatePath } from 'next/cache';

import { ROUTES } from '@supertool/config/src/routes/routes';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';

import type { UpdateProfileInput } from '../model/profile-form-schema';

import { updateProfileSchema } from '../model/profile-form-schema';

const revalidateProfileViews = (): void => {
  revalidatePath(ROUTES.settings);
  revalidatePath(ROUTES.home, 'layout');
};

export const createUpdateProfileAction =
  ({ backendApi }: Pick<ServerPorts, 'backendApi'>) =>
  async (input: UpdateProfileInput): Promise<ActionState> => {
    const parsed = updateProfileSchema.safeParse(input);

    if (!parsed.success) {
      return { status: 'error', code: ErrorCode.ValidationError };
    }

    try {
      await backendApi.users.updateMe({
        ...(parsed.data.firstName !== undefined && { firstName: parsed.data.firstName }),
        ...(parsed.data.lastName !== undefined && { lastName: parsed.data.lastName }),
        locale: parsed.data.locale,
        ...(parsed.data.defaultCurrency !== undefined && {
          defaultCurrency: parsed.data.defaultCurrency,
        }),
      });
    } catch (error) {
      return toActionState(error);
    }

    revalidateProfileViews();

    return { status: 'success' };
  };

export type UpdateProfileAction = ReturnType<typeof createUpdateProfileAction>;
