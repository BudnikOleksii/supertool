import 'server-only';
import { revalidatePath } from 'next/cache';

import { ROUTES } from '@supertool/config/src/routes/routes';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { buildDishRequestBody } from '@supertool/entities/src/dish/model/build-dish-request-body';
import { dishFormSchema } from '@supertool/entities/src/dish/model/dish-form-schema';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';

import type { SaveDishResult } from '../model/save-dish-result';
import type { CreateDishInput } from './create-create-dish-action';

import { findDishPlace } from './find-dish-place/find-dish-place';

export interface UpdateDishInput extends CreateDishInput {
  id: string;
  isNameOnly: boolean;
}

export const createUpdateDishAction =
  ({ backendApi: { dishes } }: Pick<ServerPorts, 'backendApi'>) =>
  async ({ id, values, isNameOnly, place, locale }: UpdateDishInput): Promise<SaveDishResult> => {
    const parsed = dishFormSchema.safeParse(values);

    if (!parsed.success) {
      return { status: 'error', code: ErrorCode.ValidationError };
    }

    const body = buildDishRequestBody(parsed.data);

    try {
      await dishes.update(id, isNameOnly ? { name: body.name } : body);
    } catch (error) {
      return toActionState(error);
    }

    revalidatePath(ROUTES.dishes);
    revalidatePath(ROUTES.recipes);

    return {
      status: 'success',
      place: await findDishPlace({ dishesApi: dishes, id, place, locale }),
    };
  };

export type UpdateDishAction = ReturnType<typeof createUpdateDishAction>;
