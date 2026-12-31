import 'server-only';
import { revalidatePath } from 'next/cache';

import { CATEGORY_DELETE_REFUSAL_REASON } from '@supertool/config/src/api-limits/category';
import { ROUTES } from '@supertool/config/src/routes/routes';
import type { DeleteCategoryDto } from '@supertool/core/src/api-contract/types.gen';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { parseRefusalReason } from '@supertool/core/src/app-error/parse-refusal-reason';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';

import type { DeleteCategoryState } from '../model/delete-category-state';

const REFUSAL_REASON_LIST = Object.values(CATEGORY_DELETE_REFUSAL_REASON);

export interface DeleteCategoryInput {
  id: string;
  reassignment: DeleteCategoryDto;
}

export const createDeleteCategoryAction =
  ({ backendApi }: Pick<ServerPorts, 'backendApi'>) =>
  async ({ id, reassignment }: DeleteCategoryInput): Promise<DeleteCategoryState> => {
    try {
      await backendApi.categories.remove(id, reassignment);
    } catch (error) {
      const errorState = toActionState(error);

      if (errorState.code !== ErrorCode.UnprocessableEntity) {
        return errorState;
      }

      revalidatePath(ROUTES.categories);

      const reason = parseRefusalReason(error, REFUSAL_REASON_LIST);

      return reason === undefined ? errorState : { status: 'error', code: reason };
    }

    revalidatePath(ROUTES.categories);

    return { status: 'success' };
  };

export type DeleteCategoryAction = ReturnType<typeof createDeleteCategoryAction>;
