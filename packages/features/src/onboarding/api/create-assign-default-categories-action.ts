import 'server-only';
import { revalidatePath } from 'next/cache';

import { ROUTES } from '@supertool/config/src/routes/routes';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';

import type { DefaultCategoriesResult } from '../model/default-categories-result';

export const createAssignDefaultCategoriesAction =
  ({ backendApi }: Pick<ServerPorts, 'backendApi'>) =>
  async (): Promise<DefaultCategoriesResult> => {
    try {
      const result = await backendApi.categories.createDefaults();

      revalidatePath(ROUTES.categories);

      return { status: 'success', result };
    } catch (error) {
      return toActionState(error);
    }
  };

export type AssignDefaultCategoriesAction = ReturnType<typeof createAssignDefaultCategoriesAction>;
