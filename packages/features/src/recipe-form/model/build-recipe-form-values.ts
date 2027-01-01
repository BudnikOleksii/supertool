import { UNIT_BY_MEASURE } from '@supertool/config/src/api-limits/recipe';
import type {
  RecipeIngredientResponseDto,
  RecipeResponseDto,
} from '@supertool/core/src/api-contract/types.gen';

import type { IngredientValues, RecipeFormValues } from './recipe-form-schema';

import { EMPTY_INGREDIENT, EMPTY_STEP, EMPTY_YIELD } from './empty-item';

const EMPTY_COUNT = 0;

const buildLink = ({
  dishId,
  measure,
  caloriesPerMeasure,
}: RecipeIngredientResponseDto): IngredientValues['link'] =>
  measure === null || caloriesPerMeasure === null ? null : { dishId, measure, caloriesPerMeasure };

const buildIngredientValues = (ingredient: RecipeIngredientResponseDto): IngredientValues => {
  const { id, name, quantity, unit, measure } = ingredient;
  const unitWithoutQuantity = measure === null ? EMPTY_INGREDIENT.unit : UNIT_BY_MEASURE[measure];

  return {
    ingredientId: id,
    name,
    quantity: quantity === null ? EMPTY_INGREDIENT.quantity : String(quantity),
    unit: unit ?? unitWithoutQuantity,
    link: buildLink(ingredient),
  };
};

const buildYieldValues = (recipeYield: RecipeResponseDto['yield']): RecipeFormValues['yield'] =>
  recipeYield === null
    ? EMPTY_YIELD
    : { quantity: String(recipeYield.quantity), unit: recipeYield.unit };

const fillEmpty = <TItem>(itemList: TItem[], emptyItem: TItem): TItem[] =>
  itemList.length === EMPTY_COUNT ? [emptyItem] : itemList;

export const buildRecipeFormValues = (
  recipe: RecipeResponseDto | null,
  newName = '',
): RecipeFormValues => ({
  name: recipe?.name ?? newName,
  ingredientList: fillEmpty(
    recipe?.ingredientList.map(buildIngredientValues) ?? [],
    EMPTY_INGREDIENT,
  ),
  stepList: fillEmpty(recipe?.stepList.map((text) => ({ text })) ?? [], EMPTY_STEP),
  yield: buildYieldValues(recipe?.yield ?? null),
});
