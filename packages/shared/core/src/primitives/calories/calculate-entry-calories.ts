import type { DishMeasure } from '../../api-contract/types.gen';

import { DISH_MEASURE_UNIT_COUNT } from './dish-measure-unit-count';

const QUANTITY_SCALE = 100;
const HALF_DIVISOR = 2;

interface CalculateEntryCaloriesInput {
  measure: DishMeasure;
  caloriesPerMeasure: number;
  quantity: number;
}

export const calculateEntryCalories = ({
  measure,
  caloriesPerMeasure,
  quantity,
}: CalculateEntryCaloriesInput): number => {
  const scaledCalories = caloriesPerMeasure * Math.round(quantity * QUANTITY_SCALE);
  const scale = QUANTITY_SCALE * DISH_MEASURE_UNIT_COUNT[measure];

  return Math.floor((scaledCalories + scale / HALF_DIVISOR) / scale);
};
