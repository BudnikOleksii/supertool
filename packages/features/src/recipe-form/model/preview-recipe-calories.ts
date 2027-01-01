import { DISH_MAX_CALORIES } from '@supertool/config/src/api-limits/dish';
import { MEASURE_BY_UNIT } from '@supertool/config/src/api-limits/recipe';
import type { RecipeResponseDto } from '@supertool/core/src/api-contract/types.gen';
import type { RecipeMeasure } from '@supertool/core/src/primitives/calories/calculate-recipe-calories';
import { calculateRecipeCalories } from '@supertool/core/src/primitives/calories/calculate-recipe-calories';
import { findNamesWithoutCalories } from '@supertool/entities/src/recipe/model/find-names-without-calories';

import type { IngredientValues, RecipeFormValues } from './recipe-form-schema';

import { checkIsIngredientEmpty } from './check-is-item-empty';
import { ingredientSchema, yieldSchema } from './recipe-form-schema';

interface PreviewIngredient {
  name: string;
  quantity: number | null;
  measure: NonNullable<IngredientValues['link']>['measure'] | null;
  caloriesPerMeasure: number | null;
}

export interface RecipeCaloriesPreviewValues {
  calories: RecipeResponseDto['calories'];
  nameWithoutCaloriesList: string[];
}

const parseIngredient = (values: IngredientValues): PreviewIngredient | null => {
  const { data } = ingredientSchema.safeParse(values);

  return data === undefined
    ? null
    : {
        name: data.name,
        quantity: data.quantity === '' ? null : Number(data.quantity),
        measure: data.link?.measure ?? null,
        caloriesPerMeasure: data.link?.caloriesPerMeasure ?? null,
      };
};

const parseYield = (values: RecipeFormValues['yield']): RecipeMeasure | null => {
  const { data } = yieldSchema.safeParse(values);

  return data === undefined || data.quantity === ''
    ? null
    : { measure: MEASURE_BY_UNIT[data.unit], quantity: Number(data.quantity) };
};

export const previewIngredientCalories = (values: IngredientValues): number | null => {
  const ingredient = parseIngredient(values);

  if (ingredient === null) {
    return null;
  }

  const [calories = null] = calculateRecipeCalories({
    ingredientList: [ingredient],
    recipeYield: null,
    maxCalories: DISH_MAX_CALORIES,
  }).ingredientCaloriesList;

  return calories;
};

export const previewRecipeCalories = ({
  ingredientList,
  yield: yieldValues,
}: Pick<RecipeFormValues, 'ingredientList' | 'yield'>): RecipeCaloriesPreviewValues | null => {
  const filledList = ingredientList.filter((ingredient) => !checkIsIngredientEmpty(ingredient));
  const parsedList = filledList.map(parseIngredient).filter((ingredient) => ingredient !== null);

  if (parsedList.length !== filledList.length) {
    return null;
  }

  const { total, calories, measure, problemList } = calculateRecipeCalories({
    ingredientList: parsedList,
    recipeYield: parseYield(yieldValues),
    maxCalories: DISH_MAX_CALORIES,
  });

  return {
    calories: { wholeRecipe: total, perMeasure: calories, measure, problemList },
    nameWithoutCaloriesList: findNamesWithoutCalories(parsedList),
  };
};
