import type {
  RecipeIngredientResponseDto,
  RecipeResponseDto,
} from '@supertool/core/src/api-contract/types.gen';

import type { RecipeFormValues } from './recipe-form-schema';

import { EMPTY_INGREDIENT, EMPTY_STEP } from './empty-item';

const EMPTY_COUNT = 0;

const buildIngredientValues = ({
  name,
  quantity,
  unit,
}: RecipeIngredientResponseDto): RecipeFormValues['ingredientList'][number] => ({
  name,
  quantity: quantity === null ? EMPTY_INGREDIENT.quantity : String(quantity),
  unit: unit ?? EMPTY_INGREDIENT.unit,
});

const fillEmpty = <TItem>(itemList: TItem[], emptyItem: TItem): TItem[] =>
  itemList.length === EMPTY_COUNT ? [emptyItem] : itemList;

export const buildRecipeFormValues = (recipe: RecipeResponseDto | null): RecipeFormValues => ({
  name: recipe?.name ?? '',
  ingredientList: fillEmpty(
    recipe?.ingredientList.map(buildIngredientValues) ?? [],
    EMPTY_INGREDIENT,
  ),
  stepList: fillEmpty(recipe?.stepList.map((text) => ({ text })) ?? [], EMPTY_STEP),
});
