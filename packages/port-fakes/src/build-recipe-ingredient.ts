import type { RecipeIngredientResponseDto } from '@supertool/core/src/api-contract/types.gen';

export const buildRecipeIngredient = (
  override: Partial<RecipeIngredientResponseDto> = {},
): RecipeIngredientResponseDto => ({
  id: 'ingredient-1',
  name: 'Salt',
  quantity: null,
  unit: null,
  dishId: null,
  measure: null,
  caloriesPerMeasure: null,
  calories: null,
  ...override,
});
