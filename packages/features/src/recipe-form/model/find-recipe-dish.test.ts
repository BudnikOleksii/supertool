import { expect, it } from 'vitest';

import type { DishResponseDto } from '@supertool/core/src/api-contract/types.gen';

import { findRecipeDish } from './find-recipe-dish';

const DISH: DishResponseDto = {
  id: 'dish-1',
  name: 'Borscht',
  measure: 'portion',
  calories: 250,
  recipeId: null,
  areCaloriesFromRecipe: false,
  isIngredient: false,
  createdAt: '2027-01-01T00:00:00.000Z',
  updatedAt: '2027-01-01T00:00:00.000Z',
};
const DISH_LIST = [
  DISH,
  { ...DISH, id: 'with-recipe', recipeId: 'recipe-1' },
  { ...DISH, id: 'ingredient', isIngredient: true },
];

it('finds the dish that can get a recipe', () => {
  expect(findRecipeDish({ dishId: DISH.id, dishList: DISH_LIST })).toEqual({
    status: 'ready',
    dish: DISH,
  });
});

it.each(['with-recipe', 'ingredient', 'unknown'])('refuses the dish %s', (dishId) => {
  expect(findRecipeDish({ dishId, dishList: DISH_LIST })).toEqual({ status: 'unavailable' });
});

it('knows an address without a dish and a list that could not be read', () => {
  expect(findRecipeDish({ dishId: null, dishList: null })).toEqual({ status: 'none' });
  expect(findRecipeDish({ dishId: DISH.id, dishList: null })).toEqual({ status: 'error' });
});
