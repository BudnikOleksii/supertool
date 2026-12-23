import 'server-only';
import { revalidatePath } from 'next/cache';

import { ROUTES } from '@supertool/config/src/routes/routes';
import type { DeleteCategoryDto } from '@supertool/core/src/api-contract/types.gen';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';

export interface DeleteCategoryInput {
  id: string;
  reassignment: DeleteCategoryDto;
}

export const createDeleteCategoryAction =
  ({ backendApi }: Pick<ServerPorts, 'backendApi'>) =>
  async ({ id, reassignment }: DeleteCategoryInput): Promise<ActionState> => {
    try {
      await backendApi.categories.remove(id, reassignment);
    } catch (error) {
      return toActionState(error);
    }

    revalidatePath(ROUTES.categories);

    return { status: 'success' };
  };

export type DeleteCategoryAction = ReturnType<typeof createDeleteCategoryAction>;
