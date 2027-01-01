import type { ObjectValuesUnion } from '@supertool/core/src/primitives/utility-types/object-values-union';

import type { DishMeasure } from './dish';

import { DISH_MEASURE } from './dish';

export const RECIPE_SEARCH_MAX_LENGTH = 200;

export const RECIPE_MAX_INGREDIENTS = 50;

export const RECIPE_MAX_STEPS = 50;

export const RECIPE_STEP_MIN_LENGTH = 1;

export const RECIPE_STEP_MAX_LENGTH = 1000;

export const RECIPE_YIELD_MIN_GRAMS = 1;

export const RECIPE_YIELD_MAX_GRAMS = 100_000;

export const RECIPE_QUANTITY_UNIT = {
  grams: 'grams',
  portions: 'portions',
} as const;

export type RecipeQuantityUnit = ObjectValuesUnion<typeof RECIPE_QUANTITY_UNIT>;

export const RECIPE_QUANTITY_UNIT_LIST = Object.values(RECIPE_QUANTITY_UNIT);

export const MEASURE_BY_UNIT: Readonly<Record<RecipeQuantityUnit, DishMeasure>> = {
  [RECIPE_QUANTITY_UNIT.grams]: DISH_MEASURE.hundredGrams,
  [RECIPE_QUANTITY_UNIT.portions]: DISH_MEASURE.portion,
};

export const UNIT_BY_MEASURE: Readonly<Record<DishMeasure, RecipeQuantityUnit>> = {
  [DISH_MEASURE.hundredGrams]: RECIPE_QUANTITY_UNIT.grams,
  [DISH_MEASURE.portion]: RECIPE_QUANTITY_UNIT.portions,
};
