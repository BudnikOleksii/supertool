import 'server-only';
import { revalidatePath } from 'next/cache';

import { ROUTES } from '@supertool/config/src/routes/routes';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { DishesApi } from '@supertool/core/src/ports/backend-api';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import type { StoreDishResult } from '@supertool/entities/src/dish/api/store-dish';
import { storeDish } from '@supertool/entities/src/dish/api/store-dish';
import type { DishFormValues } from '@supertool/entities/src/dish/model/dish-form-schema';
import { dishFormSchema } from '@supertool/entities/src/dish/model/dish-form-schema';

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

export const createAddProductAction =
  ({ backendApi: { dishes } }: Pick<ServerPorts, 'backendApi'>) =>
  async (values: DishFormValues): Promise<StoreDishResult> => {
    const parsed = dishFormSchema.safeParse(values);

    return parsed.success
      ? storeNewDish(dishes, parsed.data)
      : { status: 'error', code: ErrorCode.ValidationError };
  };

export type AddProductAction = ReturnType<typeof createAddProductAction>;
