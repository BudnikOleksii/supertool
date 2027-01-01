import { AppError } from '@supertool/core/src/app-error/app-error';
import type { ObjectValuesUnion } from '@supertool/core/src/primitives/utility-types/object-values-union';

import { getMessageList } from './get-message-list';

const DISH_PROBLEM_BY_MESSAGE = {
  'dishId was not found': 'dishMissing',
  'dishId must not have a recipe': 'dishHasRecipe',
  'dishId must not be an ingredient': 'dishIsIngredient',
} as const;

export type DishProblem = ObjectValuesUnion<typeof DISH_PROBLEM_BY_MESSAGE>;

export const findDishProblem = (error: unknown): DishProblem | null => {
  const messageList = error instanceof AppError ? getMessageList(error.details) : [];
  const [, problem = null] =
    Object.entries(DISH_PROBLEM_BY_MESSAGE).find(([message]) => messageList.includes(message)) ??
    [];

  return problem;
};
