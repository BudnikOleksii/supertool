import type {
  CreateRecipeDto,
  RecipeIngredientDto,
} from '@supertool/core/src/api-contract/types.gen';

import type { RecipeFormValues } from './recipe-form-schema';

import { checkIsIngredientEmpty, checkIsStepEmpty } from './check-is-item-empty';

const buildIngredient = ({
  name,
  quantity,
  unit,
}: RecipeFormValues['ingredientList'][number]): RecipeIngredientDto =>
  quantity === '' ? { name } : { name, quantity: Number(quantity), unit };

export const buildRecipeRequestBody = ({
  name,
  ingredientList,
  stepList,
}: RecipeFormValues): CreateRecipeDto => ({
  name,
  ingredientList: ingredientList
    .filter((ingredient) => !checkIsIngredientEmpty(ingredient))
    .map(buildIngredient),
  stepList: stepList.filter((step) => !checkIsStepEmpty(step)).map(({ text }) => text),
});
