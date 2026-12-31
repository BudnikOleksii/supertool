import { Decimal } from 'decimal.js';

import { DISH_MEASURE } from '@supertool/config/src/api-limits/dish';
import type { DishMeasure } from '@supertool/config/src/api-limits/dish';

const UNIT_COUNT_BY_MEASURE: Readonly<Record<DishMeasure, number>> = {
  [DISH_MEASURE.portion]: 1,
  [DISH_MEASURE.hundredGrams]: 100,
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
}: CalculateEntryCaloriesInput): number =>
  new Decimal(quantity)
    .times(caloriesPerMeasure)
    .dividedBy(UNIT_COUNT_BY_MEASURE[measure])
    .toDecimalPlaces(0, Decimal.ROUND_HALF_UP)
    .toNumber();
