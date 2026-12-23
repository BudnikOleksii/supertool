'use server';

import { revalidatePath } from 'next/cache';

import { createServerPorts } from '@supertool/app-shell/src/composition/create-server-ports';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';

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

  try {
    const { backendApi } = await createServerPorts();

    await backendApi.categories.update(id, {
      name: parsed.data.name,
      parentId: normalizeParentId(parsed.data.parentId),
    });
  } catch (error) {
    return toActionState(error);
  }

  revalidatePath(ROUTES.categories);

  return { status: 'success' };
};
