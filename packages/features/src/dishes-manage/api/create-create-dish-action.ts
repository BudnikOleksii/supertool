import 'server-only';
import { revalidatePath } from 'next/cache';

import { ROUTES } from '@supertool/config/src/routes/routes';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { DishesApi } from '@supertool/core/src/ports/backend-api';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { buildDishRequestBody } from '@supertool/entities/src/dish/model/build-dish-request-body';
import type { DishFormValues } from '@supertool/entities/src/dish/model/dish-form-schema';
import { dishFormSchema } from '@supertool/entities/src/dish/model/dish-form-schema';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';

import type { DishListPlace } from '../model/parse-dishes-search-params';
import type { SaveDishResult } from '../model/save-dish-result';

import { findDishPlace } from './find-dish-place/find-dish-place';

export interface CreateDishInput {
  values: DishFormValues;
  place: DishListPlace;
  locale: string;
}

const storeDish = async (dishesApi: DishesApi, values: DishFormValues) => {
  try {
    const { id } = await dishesApi.create(buildDishRequestBody(values));

    return { status: 'success', id } as const;
  } catch (error) {
    return toActionState(error);
  }
};

export const createCreateDishAction =
  ({ backendApi: { dishes } }: Pick<ServerPorts, 'backendApi'>) =>
  async ({ values, place, locale }: CreateDishInput): Promise<SaveDishResult> => {
    const parsed = dishFormSchema.safeParse(values);

    if (!parsed.success) {
      return { status: 'error', code: ErrorCode.ValidationError };
    }

    const stored = await storeDish(dishes, parsed.data);

    if (stored.status === 'error') {
      return stored;
    }

    revalidatePath(ROUTES.dishes);

    return {
      status: 'success',
      place: await findDishPlace({ dishesApi: dishes, id: stored.id, place, locale }),
    };
  };

export type CreateDishAction = ReturnType<typeof createCreateDishAction>;
