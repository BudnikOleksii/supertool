import 'server-only';
import { revalidatePath } from 'next/cache';

import { ROUTES } from '@supertool/config/src/routes/routes';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';

import type { CategoryFormValues } from '../model/category-form-schema';

import { categoryFormSchema } from '../model/category-form-schema';

export interface UpdateCategoryInput {
  id: string;
  values: CategoryFormValues;
}

const normalizeParentId = (value: string | null | undefined): string | null => {
  if (value === undefined || value === null || value === '') {
    return null;
  }

  return value;
};

export const createUpdateCategoryAction =
  ({ backendApi }: Pick<ServerPorts, 'backendApi'>) =>
  async ({ id, values }: UpdateCategoryInput): Promise<ActionState> => {
    const parsed = categoryFormSchema.safeParse(values);

    if (!parsed.success) {
      return { status: 'error', code: ErrorCode.ValidationError };
    }

    try {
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

export type UpdateCategoryAction = ReturnType<typeof createUpdateCategoryAction>;
