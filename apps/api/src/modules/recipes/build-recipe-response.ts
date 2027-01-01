import type { RecipeYield } from '../../shared/recipe-calories/calculate-stored-calories';
import type { RecipeIngredientResponseDto, RecipeResponseDto } from './dtos/recipe-response.dto';
import type { StoredIngredient } from './resolve-ingredient-list';

import { calculateStoredCalories } from '../../shared/recipe-calories/calculate-stored-calories';

export interface StoredRecipe {
  id: string;
  name: string;
  ingredientList: StoredIngredient[];
  stepList: string[];
  recipeYield: RecipeYield | null;
  dishId: string | null;
  createdAt: string;
  updatedAt: string;
}

const buildIngredient = (
  ingredient: StoredIngredient,
  calories: number | null,
): RecipeIngredientResponseDto => ({ ...ingredient, calories });

export const buildRecipeResponse = ({
  ingredientList,
  recipeYield,
  ...recipe
}: StoredRecipe): RecipeResponseDto => {
  const { ingredientCaloriesList, total, calories, measure, problemList } = calculateStoredCalories(
    ingredientList,
    recipeYield,
  );

  return {
    ...recipe,
    ingredientList: ingredientList.map((ingredient, index) =>
      buildIngredient(ingredient, ingredientCaloriesList[index] ?? null),
    ),
    yield: recipeYield,
    calories: { wholeRecipe: total, perMeasure: calories, measure, problemList },
  };
};
