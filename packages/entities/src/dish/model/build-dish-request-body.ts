import type { CreateDishDto } from '@supertool/core/src/api-contract/types.gen';

import type { DishFormValues } from './dish-form-schema';

export const buildDishRequestBody = ({
  name,
  measure,
  calories,
}: DishFormValues): CreateDishDto => ({
  name,
  measure,
  calories: Number(calories),
});
