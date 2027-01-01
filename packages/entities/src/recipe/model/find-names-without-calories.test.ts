import { expect, it } from 'vitest';

import { findNamesWithoutCalories } from './find-names-without-calories';

it('names the ingredients with an amount and without calories', () => {
  expect(
    findNamesWithoutCalories([
      { name: 'Cabbage', quantity: 300, caloriesPerMeasure: null },
      { name: 'Salt', quantity: null, caloriesPerMeasure: null },
      { name: 'Water', quantity: 100, caloriesPerMeasure: 0 },
    ]),
  ).toEqual(['Cabbage']);
});
