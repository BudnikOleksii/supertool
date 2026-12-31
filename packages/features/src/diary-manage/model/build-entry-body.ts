import type { DishMeasure, UpdateDiaryEntryDto } from '@supertool/core/src/api-contract/types.gen';

import type { FoodFormValues } from './food-form-schema';
import type { QuantityFormValues } from './quantity-form-schema';

import { foodFormSchema } from './food-form-schema';
import { QUANTITY_FORM_SCHEMA_BY_MEASURE } from './quantity-form-schema';

export type EntryChange =
  | { measure: null; values: FoodFormValues }
  | { measure: DishMeasure; values: QuantityFormValues };

export const buildFoodBody = (
  values: FoodFormValues,
): { calories: number; name: string } | null => {
  const parsed = foodFormSchema.safeParse(values);

  return parsed.success ? { calories: Number(parsed.data.calories), name: parsed.data.name } : null;
};

export const buildEntryChangeBody = (change: EntryChange): UpdateDiaryEntryDto | null => {
  if (change.measure === null) {
    return buildFoodBody(change.values);
  }

  const parsed = QUANTITY_FORM_SCHEMA_BY_MEASURE[change.measure].safeParse(change.values);

  return parsed.success ? { quantity: Number(parsed.data.quantity) } : null;
};
