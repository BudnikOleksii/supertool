import type { ObjectValuesUnion } from '@supertool/core/src/primitives/utility-types/object-values-union';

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
