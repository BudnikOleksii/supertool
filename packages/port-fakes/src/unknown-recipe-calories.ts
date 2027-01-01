import type { RecipeResponseDto } from '@supertool/core/src/api-contract/types.gen';

export const UNKNOWN_RECIPE_CALORIES: Pick<RecipeResponseDto, 'yield' | 'calories' | 'dishId'> = {
  yield: null,
  calories: {
    wholeRecipe: null,
    perMeasure: null,
    measure: null,
    problemList: ['noYield', 'noCountedIngredient'],
  },
  dishId: null,
};
