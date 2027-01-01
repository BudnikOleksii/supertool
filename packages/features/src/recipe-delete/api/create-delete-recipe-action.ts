import 'server-only';
import { revalidatePath } from 'next/cache';

import { DELETED_SEARCH_PARAM, ROUTES } from '@supertool/config/src/routes/routes';
import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';

export interface DeleteRecipeInput {
  id: string;
  locale: string;
}

const checkIsAlreadyDeleted = (error: unknown): boolean =>
  error instanceof AppError && error.code === ErrorCode.NotFound;

export const createDeleteRecipeAction =
  ({ backendApi: { recipes } }: Pick<ServerPorts, 'backendApi'>) =>
  async ({ id, locale }: DeleteRecipeInput): Promise<ActionState> => {
    try {
      await recipes.remove(id);
    } catch (error) {
      if (!checkIsAlreadyDeleted(error)) {
        return toActionState(error);
      }
    }

    revalidatePath(ROUTES.recipes);
    revalidatePath(ROUTES.dishes);

    return redirect({
      href: { pathname: ROUTES.recipes, query: { [DELETED_SEARCH_PARAM]: 'true' } },
      locale,
    });
  };

export type DeleteRecipeAction = ReturnType<typeof createDeleteRecipeAction>;
