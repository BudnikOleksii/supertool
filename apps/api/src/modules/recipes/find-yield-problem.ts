import {
  RECIPE_QUANTITY_UNIT,
  RECIPE_YIELD_MAX_GRAMS,
  RECIPE_YIELD_MIN_GRAMS,
} from '@supertool/config/src/api-limits/recipe';

import type { RecipeYieldDto } from './dtos/recipe-yield.dto';

import { findQuantityProblem } from '../../shared/quantities/find-quantity-problem';
import { MEASURE_BY_UNIT } from '../../shared/recipe-calories/measure-by-unit';

const FIELD_NAME = 'yield.quantity';

export const findYieldProblem = (recipeYield: RecipeYieldDto | null): string | null => {
  if (recipeYield === null) {
    return null;
  }

  const { quantity, unit } = recipeYield;

  if (unit === RECIPE_QUANTITY_UNIT.portions) {
    return findQuantityProblem({ measure: MEASURE_BY_UNIT[unit], quantity, fieldName: FIELD_NAME });
  }

  const isAllowed =
    Number.isInteger(quantity) &&
    quantity >= RECIPE_YIELD_MIN_GRAMS &&
    quantity <= RECIPE_YIELD_MAX_GRAMS;

  return isAllowed
    ? null
    : `${FIELD_NAME} must be a whole number from ${RECIPE_YIELD_MIN_GRAMS} to ${RECIPE_YIELD_MAX_GRAMS}`;
};
