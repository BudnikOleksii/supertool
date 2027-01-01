import type { DishResponseDto } from '@supertool/core/src/api-contract/types.gen';

const TIMESTAMP = '2026-12-31T00:00:00.000Z';

export const SOUP_DISH: DishResponseDto = {
  id: 'soup',
  name: 'Soup',
  measure: 'portion',
  calories: 125,
  recipeId: null,
  areCaloriesFromRecipe: false,
  isIngredient: false,
  createdAt: TIMESTAMP,
  updatedAt: TIMESTAMP,
};

export const RICE_DISH: DishResponseDto = {
  ...SOUP_DISH,
  id: 'rice',
  name: 'Rice',
  measure: 'hundredGrams',
  calories: 85,
};
