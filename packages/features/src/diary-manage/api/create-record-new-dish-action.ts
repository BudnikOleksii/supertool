import 'server-only';
import { revalidatePath } from 'next/cache';

import { ROUTES } from '@supertool/config/src/routes/routes';
import type { DishResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { DishesApi } from '@supertool/core/src/ports/backend-api';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { buildDishRequestBody } from '@supertool/entities/src/dish/model/build-dish-request-body';
import type { DishFormValues } from '@supertool/entities/src/dish/model/dish-form-schema';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';

import type { ChangeDiaryResult } from '../model/change-diary-result';
import type { NewDishFormValues } from '../model/new-dish-form-schema';
import type { ShownDay } from '../model/shown-day';

import { newDishFormSchema } from '../model/new-dish-form-schema';
import { changeDiary } from './change-diary/change-diary';

export interface RecordNewDishInput {
  values: NewDishFormValues;
  shownDay: ShownDay;
}

type StoreDishResult =
  | { status: 'success'; dish: DishResponseDto }
  | ReturnType<typeof toActionState>;

const storeDish = async (
  dishesApi: DishesApi,
  values: DishFormValues,
): Promise<StoreDishResult> => {
  try {
    const dish = await dishesApi.create(buildDishRequestBody(values));

    revalidatePath(ROUTES.dishes);
    revalidatePath(ROUTES.diary);

    return { status: 'success', dish };
  } catch (error) {
    return toActionState(error);
  }
};

export const createRecordNewDishAction =
  ({ backendApi: { dishes, foodDiary } }: Pick<ServerPorts, 'backendApi'>) =>
  async ({ values, shownDay }: RecordNewDishInput): Promise<ChangeDiaryResult> => {
    const parsed = newDishFormSchema.safeParse(values);

    if (!parsed.success) {
      return { status: 'error', code: ErrorCode.ValidationError };
    }

    const stored = await storeDish(dishes, parsed.data);

    if (stored.status === 'error') {
      return stored;
    }

    const { dish } = stored;
    const result = await changeDiary({
      foodDiaryApi: foodDiary,
      shownDay,
      request: async () =>
        foodDiary.createEntry({
          date: shownDay.date,
          dishId: dish.id,
          quantity: Number(parsed.data.quantity),
        }),
    });

    return result.status === 'error' && result.code !== ErrorCode.NotFound
      ? { ...result, storedDish: dish }
      : result;
  };

export type RecordNewDishAction = ReturnType<typeof createRecordNewDishAction>;
