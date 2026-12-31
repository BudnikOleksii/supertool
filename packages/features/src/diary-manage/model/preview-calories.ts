import type { DishMeasure } from '@supertool/core/src/api-contract/types.gen';
import { calculateEntryCalories } from '@supertool/core/src/primitives/calories/calculate-entry-calories';

import { QUANTITY_FORM_SCHEMA_BY_MEASURE } from './quantity-form-schema';

interface PreviewCaloriesInput {
  measure: DishMeasure;
  caloriesPerMeasure: number;
  quantity: string;
}

export const previewCalories = ({
  measure,
  caloriesPerMeasure,
  quantity,
}: PreviewCaloriesInput): number | null => {
  const parsed = QUANTITY_FORM_SCHEMA_BY_MEASURE[measure].safeParse({ quantity });

  return parsed.success
    ? calculateEntryCalories({
        measure,
        caloriesPerMeasure,
        quantity: Number(parsed.data.quantity),
      })
    : null;
};
