import type { DishMeasure } from '../../api-contract/types.gen';

import { DISH_MEASURE_UNIT_COUNT } from './dish-measure-unit-count';
import { divideHalfUp, QUANTITY_SCALE, scaleQuantity } from './scaled-quantity';

interface CalculateEntryCaloriesInput {
  measure: DishMeasure;
  caloriesPerMeasure: number;
  quantity: number;
}

export const calculateEntryCalories = ({
  measure,
  caloriesPerMeasure,
  quantity,
}: CalculateEntryCaloriesInput): number =>
  divideHalfUp(
    caloriesPerMeasure * scaleQuantity(quantity),
    QUANTITY_SCALE * DISH_MEASURE_UNIT_COUNT[measure],
  );
