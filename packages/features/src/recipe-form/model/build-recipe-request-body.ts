import type {
  CreateRecipeDto,
  RecipeIngredientDto,
} from '@supertool/core/src/api-contract/types.gen';

import type { IngredientValues, RecipeFormValues } from './recipe-form-schema';

import { checkIsIngredientEmpty, checkIsStepEmpty } from './check-is-item-empty';

const buildOrigin = ({
  name,
  link,
}: IngredientValues): Pick<RecipeIngredientDto, 'name' | 'dishId'> =>
  link === null || link.dishId === null ? { name } : { dishId: link.dishId };

const buildIngredient = (ingredient: IngredientValues): RecipeIngredientDto => {
  const { ingredientId, quantity, unit } = ingredient;

  return {
    ...(ingredientId === null ? {} : { id: ingredientId }),
    ...buildOrigin(ingredient),
    ...(quantity === '' ? {} : { quantity: Number(quantity), unit }),
  };
};

export const buildRecipeRequestBody = ({
  name,
  ingredientList,
  stepList,
  yield: { quantity, unit },
}: RecipeFormValues): CreateRecipeDto => ({
  name,
  ingredientList: ingredientList
    .filter((ingredient) => !checkIsIngredientEmpty(ingredient))
    .map(buildIngredient),
  stepList: stepList.filter((step) => !checkIsStepEmpty(step)).map(({ text }) => text),
  yield: quantity === '' ? null : { quantity: Number(quantity), unit },
});
