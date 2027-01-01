import {
  RECIPE_QUANTITY_UNIT,
  RECIPE_YIELD_MAX_GRAMS,
  RECIPE_YIELD_MIN_GRAMS,
} from '@supertool/config/src/api-limits/recipe';
import type { RecipeQuantityUnit } from '@supertool/config/src/api-limits/recipe';
import { checkArePortionsValid } from '@supertool/entities/src/quantity/model/check-quantity';

const WHOLE_NUMBER_PATTERN = /^\d+$/u;

const checkIsWeightValid = (value: string): boolean =>
  WHOLE_NUMBER_PATTERN.test(value) &&
  Number(value) >= RECIPE_YIELD_MIN_GRAMS &&
  Number(value) <= RECIPE_YIELD_MAX_GRAMS;

export const checkIsYieldValid = (value: string, unit: RecipeQuantityUnit): boolean =>
  unit === RECIPE_QUANTITY_UNIT.portions ? checkArePortionsValid(value) : checkIsWeightValid(value);
