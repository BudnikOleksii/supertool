import type { ObjectValuesUnion } from '@supertool/core/src/primitives/utility-types/object-values-union';

export const INGREDIENT_PROBLEM = {
  dishGone: 'dishGone',
  dishOfRecipe: 'dishOfRecipe',
  measureChanged: 'measureChanged',
} as const;

export interface IngredientProblem {
  index: number;
  problem: ObjectValuesUnion<typeof INGREDIENT_PROBLEM>;
}
