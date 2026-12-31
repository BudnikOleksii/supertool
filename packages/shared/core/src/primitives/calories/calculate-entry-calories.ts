import type { DishMeasure } from '../../api-contract/types.gen';

const QUANTITY_SCALE = 100;
const HALF_DIVISOR = 2;

const UNIT_COUNT_BY_MEASURE: Readonly<Record<DishMeasure, number>> = {
  portion: 1,
  hundredGrams: 100,
};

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
  const scale = QUANTITY_SCALE * UNIT_COUNT_BY_MEASURE[measure];

  return Math.floor((scaledCalories + scale / HALF_DIVISOR) / scale);
};
