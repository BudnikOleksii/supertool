import 'server-only';
import { revalidatePath } from 'next/cache';

import { ROUTES } from '@supertool/config/src/routes/routes';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { DishesApi } from '@supertool/core/src/ports/backend-api';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import type { StoreDishResult } from '@supertool/entities/src/dish/api/store-dish';
import { storeDish } from '@supertool/entities/src/dish/api/store-dish';
import type { DishFormValues } from '@supertool/entities/src/dish/model/dish-form-schema';

import type { ChangeDiaryResult } from '../model/change-diary-result';
import type { NewDishFormValues } from '../model/new-dish-form-schema';
import type { ShownDay } from '../model/shown-day';

import { newDishFormSchema } from '../model/new-dish-form-schema';
import { changeDiary } from './change-diary/change-diary';

export interface RecordNewDishInput {
  values: NewDishFormValues;
  shownDay: ShownDay;
}

const storeNewDish = async (
  dishesApi: DishesApi,
  values: DishFormValues,
): Promise<StoreDishResult> => {
  const result = await storeDish(dishesApi, values);

  if (result.status === 'success') {
    revalidatePath(ROUTES.dishes);
    revalidatePath(ROUTES.diary);
  }

  return result;
};

export const createRecordNewDishAction =
  ({ backendApi: { dishes, foodDiary } }: Pick<ServerPorts, 'backendApi'>) =>
  async ({ values, shownDay }: RecordNewDishInput): Promise<ChangeDiaryResult> => {
    const parsed = newDishFormSchema.safeParse(values);

    if (!parsed.success) {
      return { status: 'error', code: ErrorCode.ValidationError };
    }

    const stored = await storeNewDish(dishes, parsed.data);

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
