import type { RecipeIngredientResponseDto } from '@supertool/core/src/api-contract/types.gen';

type Ingredient = Pick<RecipeIngredientResponseDto, 'name' | 'quantity' | 'caloriesPerMeasure'>;

export const findNamesWithoutCalories = (ingredientList: Ingredient[]): string[] =>
  ingredientList
    .filter(({ quantity, caloriesPerMeasure }) => quantity !== null && caloriesPerMeasure === null)
    .map(({ name }) => name);
