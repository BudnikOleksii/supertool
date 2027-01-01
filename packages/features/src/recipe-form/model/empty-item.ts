import { RECIPE_QUANTITY_UNIT } from '@supertool/config/src/api-limits/recipe';

import type { RecipeFormValues } from './recipe-form-schema';

export const EMPTY_INGREDIENT: RecipeFormValues['ingredientList'][number] = {
  name: '',
  quantity: '',
  unit: RECIPE_QUANTITY_UNIT.grams,
};

export const EMPTY_STEP: RecipeFormValues['stepList'][number] = { text: '' };
