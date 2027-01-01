import type { DishResponseDto } from '@supertool/core/src/api-contract/types.gen';

export const buildDish = (override: Partial<DishResponseDto> = {}): DishResponseDto => ({
  id: 'dish-1',
  name: 'Beetroot',
  measure: 'hundredGrams',
  calories: 50,
  recipeId: null,
  areCaloriesFromRecipe: false,
  isIngredient: false,
  createdAt: '2027-01-01T00:00:00.000Z',
  updatedAt: '2027-01-01T00:00:00.000Z',
  ...override,
});
