import 'server-only';
import type { DishResponseDto } from '@supertool/core/src/api-contract/types.gen';
import type { DishesApi } from '@supertool/core/src/ports/backend-api';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';

import type { DishFormValues } from '../model/dish-form-schema';

import { buildDishRequestBody } from '../model/build-dish-request-body';

export type StoreDishResult =
  | { status: 'success'; dish: DishResponseDto }
  | ReturnType<typeof toActionState>;

export const storeDish = async (
  dishesApi: DishesApi,
  values: DishFormValues,
): Promise<StoreDishResult> => {
  try {
    return { status: 'success', dish: await dishesApi.create(buildDishRequestBody(values)) };
  } catch (error) {
    return toActionState(error);
  }
};
