import type { DishMeasure } from '@supertool/core/src/api-contract/types.gen';

const DEFAULT_QUANTITY_BY_MEASURE: Record<DishMeasure, string> = {
  portion: '1',
  hundredGrams: '',
};

export const getDefaultQuantity = (measure: DishMeasure): string =>
  DEFAULT_QUANTITY_BY_MEASURE[measure];
