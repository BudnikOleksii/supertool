import 'server-only';
import { revalidatePath } from 'next/cache';

import { ROUTES } from '@supertool/config/src/routes/routes';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { ServerPorts } from '@supertool/core/src/ports/registry';

import type { CategoryInput } from '../model/category-form-schema';
import type { CategoryFormState } from '../model/category-form-state';

import { categoryInputSchema } from '../model/category-form-schema';
import { toCategoryFormState } from './to-category-form-state/to-category-form-state';

export const createCreateCategoryAction =
  ({ backendApi }: Pick<ServerPorts, 'backendApi'>) =>
  async (values: CategoryInput): Promise<CategoryFormState> => {
    const parsed = categoryInputSchema.safeParse(values);

    if (!parsed.success) {
      return { status: 'error', code: ErrorCode.ValidationError };
    }

    try {
      await backendApi.categories.create({
        name: parsed.data.name,
        type: parsed.data.type,
        ...(parsed.data.parentId ? { parentId: parsed.data.parentId } : {}),
        ...(parsed.data.monthlyLimit ? { monthlyLimit: parsed.data.monthlyLimit } : {}),
      });
    } catch (error) {
      return toCategoryFormState(error);
    }

    revalidatePath(ROUTES.categories);

    return { status: 'success' };
  };

export type CreateCategoryAction = ReturnType<typeof createCreateCategoryAction>;
