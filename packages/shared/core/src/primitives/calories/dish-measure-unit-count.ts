import type { DishMeasure } from '../../api-contract/types.gen';

export const DISH_MEASURE_UNIT_COUNT: Readonly<Record<DishMeasure, number>> = {
  portion: 1,
  hundredGrams: 100,
};
