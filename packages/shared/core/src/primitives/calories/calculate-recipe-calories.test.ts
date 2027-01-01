import { describe, expect, it } from 'vitest';

import type { DishMeasure } from '../../api-contract/types.gen';
import type { RecipeCaloriesIngredient, RecipeMeasure } from './calculate-recipe-calories';

import { calculateRecipeCalories } from './calculate-recipe-calories';

const MAX_CALORIES = 10_000;
const EGG: RecipeCaloriesIngredient = {
  quantity: 0.5,
  measure: 'portion',
  caloriesPerMeasure: 125,
};
const BEETROOT: RecipeCaloriesIngredient = {
  quantity: 150,
  measure: 'hundredGrams',
  caloriesPerMeasure: 85,
};
const SALT: RecipeCaloriesIngredient = { quantity: null, measure: null, caloriesPerMeasure: null };
const SALT_OF_THE_LIST: RecipeCaloriesIngredient = {
  ...SALT,
  measure: 'portion',
  caloriesPerMeasure: 5,
};
const UNKNOWN: RecipeCaloriesIngredient = { ...SALT, quantity: 100 };
const TWO_PORTIONS = { measure: 'portion', quantity: 2 } as const;

const calculate = (
  ingredientList: RecipeCaloriesIngredient[],
  recipeYield: RecipeMeasure | null = TWO_PORTIONS,
) => calculateRecipeCalories({ ingredientList, recipeYield, maxCalories: MAX_CALORIES });

const ONE_KCAL: RecipeCaloriesIngredient = {
  quantity: 1,
  measure: 'portion',
  caloriesPerMeasure: 1,
};
const THOUSAND_KCAL: RecipeCaloriesIngredient = { ...ONE_KCAL, caloriesPerMeasure: 1000 };
const LARGEST: RecipeCaloriesIngredient = {
  quantity: 100,
  measure: 'portion',
  caloriesPerMeasure: MAX_CALORIES,
};
const LARGEST_LIST: RecipeCaloriesIngredient[] = Array.from({ length: 50 }, () => LARGEST);

interface RoundingCase {
  ingredientList: RecipeCaloriesIngredient[];
  measure: DishMeasure;
  quantity: number;
  calories: number;
}

const ROUNDED_CALORIES = { egg: 63, beetroot: 128 };

describe('calculateRecipeCalories', () => {
  it('rounds every ingredient and the total from their own exact values', () => {
    expect(calculate([EGG, BEETROOT, SALT, SALT_OF_THE_LIST])).toEqual({
      ingredientCaloriesList: [ROUNDED_CALORIES.egg, ROUNDED_CALORIES.beetroot, null, null],
      total: 190,
      calories: 95,
      measure: 'portion',
      problemList: [],
    });
  });

  it.each<RoundingCase>([
    { ingredientList: [THOUSAND_KCAL], measure: 'portion', quantity: 3, calories: 333 },
    { ingredientList: [ONE_KCAL], measure: 'portion', quantity: 2, calories: 1 },
    { ingredientList: [THOUSAND_KCAL], measure: 'portion', quantity: 2.5, calories: 400 },
    { ingredientList: [THOUSAND_KCAL], measure: 'hundredGrams', quantity: 1250, calories: 80 },
    { ingredientList: [ONE_KCAL], measure: 'hundredGrams', quantity: 200, calories: 1 },
    { ingredientList: [ONE_KCAL], measure: 'hundredGrams', quantity: 201, calories: 0 },
    {
      ingredientList: [
        { ...ONE_KCAL, quantity: 0.29 },
        { ...ONE_KCAL, quantity: 0.21 },
      ],
      measure: 'portion',
      quantity: 1,
      calories: 1,
    },
    {
      ingredientList: [{ ...LARGEST, quantity: 1 }],
      measure: 'portion',
      quantity: 1,
      calories: MAX_CALORIES,
    },
  ])(
    '$ingredientList in $quantity ($measure): $calories kcal',
    ({ ingredientList, calories, ...recipeYield }) => {
      expect(calculate(ingredientList, recipeYield)).toMatchObject({
        calories,
        measure: recipeYield.measure,
        problemList: [],
      });
    },
  );

  it('gives the total without a yield', () => {
    expect(calculate([EGG, BEETROOT], null)).toMatchObject({
      total: 190,
      calories: null,
      measure: null,
      problemList: ['noYield'],
    });
  });

  it.each([
    [[], ['noCountedIngredient']],
    [[SALT, SALT_OF_THE_LIST], ['noCountedIngredient']],
    [[EGG, UNKNOWN], ['ingredientWithoutCalories']],
    [[UNKNOWN], ['noCountedIngredient', 'ingredientWithoutCalories']],
  ])('knows no total of %j', (ingredientList, problemList) => {
    expect(calculate(ingredientList)).toMatchObject({
      total: null,
      calories: null,
      measure: null,
      problemList,
    });
  });

  it('refuses a result above the limit and keeps the total', () => {
    expect(calculate([{ ...LARGEST, quantity: 2 }, ONE_KCAL])).toMatchObject({
      total: 20_001,
      calories: null,
      measure: null,
      problemList: ['tooManyCalories'],
    });
  });

  it('stays exact with the largest values', () => {
    expect(
      calculate([...LARGEST_LIST, ONE_KCAL], { measure: 'hundredGrams', quantity: 100_000 }),
    ).toMatchObject({
      total: 50_000_001,
      calories: null,
      problemList: ['tooManyCalories'],
    });
  });
});
