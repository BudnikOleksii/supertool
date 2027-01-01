import type { DishResponseDto } from '@supertool/core/src/api-contract/types.gen';

const TIMESTAMP = '2026-12-31T00:00:00.000Z';

export const buildDish = (override: Partial<DishResponseDto> = {}): DishResponseDto => ({
  id: 'dish-1',
  name: 'Borscht',
  measure: 'portion',
  calories: 250,
  recipeId: null,
  areCaloriesFromRecipe: false,
  isIngredient: false,
  createdAt: TIMESTAMP,
  updatedAt: TIMESTAMP,
  ...override,
});
