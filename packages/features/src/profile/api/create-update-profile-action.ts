'use server';

import { revalidatePath } from 'next/cache';

import { createServerPorts } from '@supertool/app-shell/src/composition/create-server-ports';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';

import type { ProfileFormValues } from '../app/[locale]/settings/constants/profile-form-schema';

import { profileFormSchema } from '../app/[locale]/settings/constants/profile-form-schema';

const revalidateProfileViews = (): void => {
  revalidatePath(ROUTES.settings);
  revalidatePath(ROUTES.home, 'layout');
};

export const updateProfile = async (values: ProfileFormValues): Promise<ActionState> => {
  const parsed = profileFormSchema.safeParse(values);

  if (!parsed.success) {
    return { status: 'error', code: ErrorCode.ValidationError };
  }

  try {
    const { backendApi } = await createServerPorts();

    await backendApi.users.updateMe({
      firstName: parsed.data.firstName,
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
