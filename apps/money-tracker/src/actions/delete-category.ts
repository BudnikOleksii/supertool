'use server';

import { revalidatePath } from 'next/cache';

import { createServerPorts } from '@supertool/app-shell/src/composition/create-server-ports';
import { ROUTES } from '@supertool/config/src/routes/routes';
import type { DeleteCategoryDto } from '@supertool/core/src/api-contract/types.gen';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';

export const deleteCategory = async (
  id: string,
  reassignment: DeleteCategoryDto = {},
): Promise<ActionState> => {
  try {
    const { backendApi } = await createServerPorts();

    await backendApi.categories.remove(id, reassignment);
  } catch (error) {
    return toActionState(error);
  }

  revalidatePath(ROUTES.categories);

  return { status: 'success' };
};
