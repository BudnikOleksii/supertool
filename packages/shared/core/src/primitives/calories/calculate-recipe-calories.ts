import type { DishMeasure } from '../../api-contract/types.gen';
import type { ObjectValuesUnion } from '../utility-types/object-values-union';

import { calculateEntryCalories } from './calculate-entry-calories';
import { DISH_MEASURE_UNIT_COUNT } from './dish-measure-unit-count';

const QUANTITY_SCALE = 100;
const EXACT_SCALE = QUANTITY_SCALE * DISH_MEASURE_UNIT_COUNT.hundredGrams;
const ROUNDING_FACTOR = 2;
const NO_CALORIES = 0;
const NO_ITEMS = 0;

export const RECIPE_CALORIES_PROBLEM = {
  noYield: 'noYield',
  noCountedIngredient: 'noCountedIngredient',
  ingredientWithoutCalories: 'ingredientWithoutCalories',
  tooManyCalories: 'tooManyCalories',
} as const;

export type RecipeCaloriesProblem = ObjectValuesUnion<typeof RECIPE_CALORIES_PROBLEM>;

export interface RecipeCaloriesIngredient {
  quantity: number | null;
  measure: DishMeasure | null;
  caloriesPerMeasure: number | null;
}

export interface RecipeMeasure {
  measure: DishMeasure;
  quantity: number;
}

interface CalculateRecipeCaloriesInput {
  ingredientList: RecipeCaloriesIngredient[];
  recipeYield: RecipeMeasure | null;
  maxCalories: number;
}

interface CountedIngredient extends RecipeMeasure {
  caloriesPerMeasure: number;
}

export interface RecipeCalories {
  ingredientCaloriesList: (number | null)[];
  total: number | null;
  calories: number | null;
  measure: DishMeasure | null;
  problemList: RecipeCaloriesProblem[];
}

const divideHalfUp = (dividend: number, divisor: number): number =>
  Math.floor((ROUNDING_FACTOR * dividend + divisor) / (ROUNDING_FACTOR * divisor));

const scaleQuantity = (quantity: number): number => Math.round(quantity * QUANTITY_SCALE);

const findCounted = ({
  quantity,
  measure,
  caloriesPerMeasure,
}: RecipeCaloriesIngredient): CountedIngredient | null =>
  quantity === null || measure === null || caloriesPerMeasure === null
    ? null
    : { quantity, measure, caloriesPerMeasure };

const calculateExactCalories = ({
  measure,
  caloriesPerMeasure,
  quantity,
}: CountedIngredient): number =>
  (caloriesPerMeasure * scaleQuantity(quantity) * DISH_MEASURE_UNIT_COUNT.hundredGrams) /
  DISH_MEASURE_UNIT_COUNT[measure];

const calculatePerMeasure = (exactTotal: number, { measure, quantity }: RecipeMeasure): number =>
  divideHalfUp(
    exactTotal * QUANTITY_SCALE * DISH_MEASURE_UNIT_COUNT[measure],
    EXACT_SCALE * scaleQuantity(quantity),
  );

export const calculateRecipeCalories = ({
  ingredientList,
  recipeYield,
  maxCalories,
}: CalculateRecipeCaloriesInput): RecipeCalories => {
  const foundList = ingredientList.map(findCounted);
  const countedList = foundList.filter((ingredient) => ingredient !== null);
  const isComplete = ingredientList.every(
    ({ quantity }, index) => quantity === null || foundList[index] !== null,
  );
  const exactTotal = countedList
    .map(calculateExactCalories)
    .reduce((sum, calories) => sum + calories, NO_CALORIES);
  const isTotalKnown = isComplete && countedList.length > NO_ITEMS;
  const perMeasure =
    isTotalKnown && recipeYield !== null ? calculatePerMeasure(exactTotal, recipeYield) : null;
  const calories = perMeasure !== null && perMeasure <= maxCalories ? perMeasure : null;
  const isPresentByProblem: Record<RecipeCaloriesProblem, boolean> = {
    noYield: recipeYield === null,
    noCountedIngredient: countedList.length === NO_ITEMS,
    ingredientWithoutCalories: !isComplete,
    tooManyCalories: perMeasure !== null && calories === null,
  };

  return {
    ingredientCaloriesList: foundList.map((ingredient) =>
      ingredient === null ? null : calculateEntryCalories(ingredient),
    ),
    total: isTotalKnown ? divideHalfUp(exactTotal, EXACT_SCALE) : null,
    calories,
    measure: calories === null ? null : (recipeYield?.measure ?? null),
    problemList: Object.values(RECIPE_CALORIES_PROBLEM).filter(
      (problem) => isPresentByProblem[problem],
    ),
  };
};
