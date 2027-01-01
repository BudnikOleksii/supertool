import { MEASURE_BY_UNIT } from '@supertool/config/src/api-limits/recipe';

import type { RecipeIngredientDto } from './dtos/recipe-ingredient.dto';

import { findQuantityProblem } from '../../shared/quantities/find-quantity-problem';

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

export const findIngredientProblemList = (ingredientList: RecipeIngredientDto[]): string[] => {
  const idList = ingredientList.map(({ id }) => id).filter((id) => id !== undefined);
  const repeatProblemList =
    new Set(idList).size === idList.length ? [] : ['ingredientList must not repeat an id'];

  return [
    ...ingredientList.map(findProblem).filter((problem) => problem !== null),
    ...repeatProblemList,
  ];
};
