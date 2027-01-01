import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';

import type { IngredientProblem } from './ingredient-problem';
import type { RecipeFormValues } from './recipe-form-schema';

import { checkIsIngredientEmpty } from './check-is-item-empty';
import { INGREDIENT_PROBLEM } from './ingredient-problem';

const PATH_PATTERN = /^ingredientList\.(?<index>\d+)\.(?<field>dishId|unit)\b/u;
const PROBLEM_BY_CODE_AND_FIELD: Readonly<Record<string, IngredientProblem['problem']>> = {
  [`${ErrorCode.NotFound}.dishId`]: INGREDIENT_PROBLEM.dishGone,
  [`${ErrorCode.ValidationError}.dishId`]: INGREDIENT_PROBLEM.dishOfRecipe,
  [`${ErrorCode.ValidationError}.unit`]: INGREDIENT_PROBLEM.measureChanged,
};

const getMessageList = (details: unknown): string[] => {
  if (typeof details !== 'object' || details === null || !('messages' in details)) {
    return [];
  }

  const { messages } = details;

  return Array.isArray(messages)
    ? messages.filter((message): message is string => typeof message === 'string')
    : [];
};

export const findIngredientProblemList = (
  error: unknown,
  ingredientList: RecipeFormValues['ingredientList'],
): IngredientProblem[] => {
  if (!(error instanceof AppError)) {
    return [];
  }

  const sentIndexList = [...ingredientList.entries()]
    .filter(([, ingredient]) => !checkIsIngredientEmpty(ingredient))
    .map(([index]) => index);

  return getMessageList(error.details).flatMap((message) => {
    const { index: sentIndex, field } = PATH_PATTERN.exec(message)?.groups ?? {};
    const problem = PROBLEM_BY_CODE_AND_FIELD[`${error.code}.${field}`];
    const index = sentIndexList[Number(sentIndex)];

    return problem === undefined || index === undefined ? [] : [{ index, problem }];
  });
};
