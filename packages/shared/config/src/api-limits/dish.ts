import type { ObjectValuesUnion } from '@supertool/core/src/primitives/utility-types/object-values-union';

export const DISH_MIN_CALORIES = 0;

export const DISH_MAX_CALORIES = 10_000;

export const DISH_SEARCH_MAX_LENGTH = 200;

export const DISH_SORT_BY = {
  name: 'name',
  mostRecorded: 'mostRecorded',
} as const;

export type DishSortBy = ObjectValuesUnion<typeof DISH_SORT_BY>;

export const DISH_SORT_BY_LIST = Object.values(DISH_SORT_BY);

export const DISH_USE_PERIOD_DAYS = 30;

export const DISH_MEASURE = {
  portion: 'portion',
  hundredGrams: 'hundredGrams',
} as const;

export type DishMeasure = ObjectValuesUnion<typeof DISH_MEASURE>;

export const DISH_MEASURE_LIST = Object.values(DISH_MEASURE);
