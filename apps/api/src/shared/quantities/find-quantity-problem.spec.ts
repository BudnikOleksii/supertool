import { describe, expect, it } from 'vitest';

import type { DishMeasure } from '@supertool/config/src/api-limits/dish';

import { findQuantityProblem } from './find-quantity-problem';

interface QuantityCase {
  measure: DishMeasure;
  quantity: number;
}

describe('findQuantityProblem', () => {
  it.each<QuantityCase>([
    { measure: 'portion', quantity: 0.01 },
    { measure: 'portion', quantity: 1.15 },
    { measure: 'portion', quantity: 100 },
    { measure: 'hundredGrams', quantity: 1 },
    { measure: 'hundredGrams', quantity: 10_000 },
  ])('accepts for $measure the quantity $quantity', ({ measure, quantity }) => {
    expect(findQuantityProblem({ measure, quantity })).toBeNull();
  });

  it.each<QuantityCase>([
    { measure: 'portion', quantity: 0 },
    { measure: 'portion', quantity: -1 },
    { measure: 'portion', quantity: 1.155 },
    { measure: 'portion', quantity: 1e-7 },
    { measure: 'portion', quantity: 100.01 },
    { measure: 'hundredGrams', quantity: 0.5 },
    { measure: 'hundredGrams', quantity: 150.5 },
    { measure: 'hundredGrams', quantity: 10_001 },
  ])('refuses for $measure the quantity $quantity', ({ measure, quantity }) => {
    expect(findQuantityProblem({ measure, quantity })).toMatch(/^quantity /u);
  });

  it('names the field that it is asked about', () => {
    expect(
      findQuantityProblem({
        measure: 'portion',
        quantity: 0,
        fieldName: 'ingredientList.1.quantity',
      }),
    ).toMatch(/^ingredientList\.1\.quantity must be /u);
  });
});
