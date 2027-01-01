import { DISH_MEASURE } from '@supertool/config/src/api-limits/dish';
import type { DishMeasure } from '@supertool/config/src/api-limits/dish';
import { RECIPE_QUANTITY_UNIT } from '@supertool/config/src/api-limits/recipe';
import type { RecipeQuantityUnit } from '@supertool/config/src/api-limits/recipe';

import type { RecipeIngredientDto } from './dtos/recipe-ingredient.dto';

import { findQuantityProblem } from '../../shared/quantities/find-quantity-problem';

const MEASURE_BY_UNIT: Readonly<Record<RecipeQuantityUnit, DishMeasure>> = {
  [RECIPE_QUANTITY_UNIT.grams]: DISH_MEASURE.hundredGrams,
  [RECIPE_QUANTITY_UNIT.portions]: DISH_MEASURE.portion,
};

const findProblem = ({ quantity, unit }: RecipeIngredientDto, index: number): string | null => {
  const path = `ingredientList.${index}`;

  if (quantity === undefined) {
    return unit === undefined ? null : `${path}.unit must be sent together with quantity`;
  }

  if (unit === undefined) {
    return `${path}.quantity must be sent together with unit`;
  }

  return findQuantityProblem({
    measure: MEASURE_BY_UNIT[unit],
    quantity,
    fieldName: `${path}.quantity`,
  });
};

export const findIngredientProblemList = (ingredientList: RecipeIngredientDto[]): string[] =>
  ingredientList.map(findProblem).filter((problem) => problem !== null);
