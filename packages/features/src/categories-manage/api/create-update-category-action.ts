import 'server-only';
import { revalidatePath } from 'next/cache';

import { ROUTES } from '@supertool/config/src/routes/routes';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { ServerPorts } from '@supertool/core/src/ports/registry';

import type { CategoryInput } from '../model/category-form-schema';
import type { CategoryFormState } from '../model/category-form-state';

import { categoryInputSchema } from '../model/category-form-schema';
import { toCategoryFormState } from './to-category-form-state/to-category-form-state';

export interface UpdateCategoryInput {
  id: string;
  values: CategoryInput;
}

const normalizeParentId = (value: string | null | undefined): string | null => {
  if (value === undefined || value === null || value === '') {
    return null;
  }

  return value;
};

export const createUpdateCategoryAction =
  ({ backendApi }: Pick<ServerPorts, 'backendApi'>) =>
  async ({ id, values }: UpdateCategoryInput): Promise<CategoryFormState> => {
    const parsed = categoryInputSchema.safeParse(values);

    if (!parsed.success) {
      return { status: 'error', code: ErrorCode.ValidationError };
    }

    try {
      await backendApi.categories.update(id, {
        name: parsed.data.name,
        parentId: normalizeParentId(parsed.data.parentId),
        ...(parsed.data.monthlyLimit === undefined
          ? {}
          : { monthlyLimit: parsed.data.monthlyLimit }),
      });
    } catch (error) {
      return toCategoryFormState(error);
    }

    revalidatePath(ROUTES.categories);

    return { status: 'success' };
  };

export type UpdateCategoryAction = ReturnType<typeof createUpdateCategoryAction>;
