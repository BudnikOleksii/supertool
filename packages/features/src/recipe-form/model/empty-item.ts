import { RECIPE_QUANTITY_UNIT } from '@supertool/config/src/api-limits/recipe';

import type { IngredientValues, RecipeFormValues } from './recipe-form-schema';

export const EMPTY_INGREDIENT: IngredientValues = {
  ingredientId: null,
  name: '',
  quantity: '',
  unit: RECIPE_QUANTITY_UNIT.grams,
  link: null,
};

export const EMPTY_STEP: RecipeFormValues['stepList'][number] = { text: '' };

export const EMPTY_YIELD: RecipeFormValues['yield'] = {
  quantity: '',
  unit: RECIPE_QUANTITY_UNIT.portions,
};
