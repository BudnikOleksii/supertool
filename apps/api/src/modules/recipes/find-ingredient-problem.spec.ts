import { describe, expect, it } from 'vitest';

import { findIngredientProblemList } from './find-ingredient-problem';

describe('findIngredientProblemList', () => {
  it('accepts an quantity with its unit and no quantity at all', () => {
    expect(
      findIngredientProblemList([
        { name: 'Flour', quantity: 10_000, unit: 'grams' },
        { name: 'Egg', quantity: 0.5, unit: 'portions' },
        { name: 'Salt' },
      ]),
    ).toEqual([]);
  });

  it('names every wrong quantity by the place of its ingredient', () => {
    expect(
      findIngredientProblemList([
        { name: 'Salt' },
        { name: 'Flour', quantity: 1.5, unit: 'grams' },
        { name: 'Egg', quantity: 101, unit: 'portions' },
        { name: 'Milk', quantity: 200 },
        { name: 'Oil', unit: 'grams' },
      ]),
    ).toEqual([
      'ingredientList.1.quantity must be a whole number from 1 to 10000',
      'ingredientList.2.quantity must be a number with at most 2 decimals from 0.01 to 100',
      'ingredientList.3.quantity must be sent together with unit',
      'ingredientList.4.unit must be sent together with quantity',
    ]);
  });
});
