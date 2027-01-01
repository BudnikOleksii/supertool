import { DISH_MAX_CALORIES } from '@supertool/config/src/api-limits/dish';
import { MEASURE_BY_UNIT } from '@supertool/config/src/api-limits/recipe';
import type { RecipeQuantityUnit } from '@supertool/config/src/api-limits/recipe';
import { calculateRecipeCalories } from '@supertool/core/src/primitives/calories/calculate-recipe-calories';
import type {
  RecipeCalories,
  RecipeCaloriesIngredient,
} from '@supertool/core/src/primitives/calories/calculate-recipe-calories';

export interface RecipeYield {
  quantity: number;
  unit: RecipeQuantityUnit;
}

export const calculateStoredCalories = (
  ingredientList: RecipeCaloriesIngredient[],
  recipeYield: RecipeYield | null,
): RecipeCalories =>
  calculateRecipeCalories({
    ingredientList,
    recipeYield: recipeYield && {
      measure: MEASURE_BY_UNIT[recipeYield.unit],
      quantity: recipeYield.quantity,
    },
    maxCalories: DISH_MAX_CALORIES,
  });
