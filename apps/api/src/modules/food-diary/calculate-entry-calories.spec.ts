import { describe, expect, it } from 'vitest';

import type { DishMeasure } from '@supertool/config/src/api-limits/dish';

import { calculateEntryCalories } from './calculate-entry-calories';

interface CalculationCase {
  measure: DishMeasure;
  caloriesPerMeasure: number;
  quantity: number;
  calories: number;
}

describe('calculateEntryCalories', () => {
  it.each<CalculationCase>([
    { measure: 'portion', caloriesPerMeasure: 250, quantity: 1, calories: 250 },
    { measure: 'portion', caloriesPerMeasure: 125, quantity: 0.5, calories: 63 },
    { measure: 'portion', caloriesPerMeasure: 5, quantity: 0.1, calories: 1 },
    { measure: 'portion', caloriesPerMeasure: 4, quantity: 0.1, calories: 0 },
    { measure: 'portion', caloriesPerMeasure: 100, quantity: 1.15, calories: 115 },
    { measure: 'portion', caloriesPerMeasure: 110, quantity: 1.15, calories: 127 },
    { measure: 'portion', caloriesPerMeasure: 10, quantity: 1.15, calories: 12 },
    { measure: 'portion', caloriesPerMeasure: 50, quantity: 1.01, calories: 51 },
    { measure: 'portion', caloriesPerMeasure: 50, quantity: 0.29, calories: 15 },
    { measure: 'portion', caloriesPerMeasure: 0, quantity: 3, calories: 0 },
    { measure: 'portion', caloriesPerMeasure: 10_000, quantity: 100, calories: 1_000_000 },
    { measure: 'hundredGrams', caloriesPerMeasure: 85, quantity: 150, calories: 128 },
    { measure: 'hundredGrams', caloriesPerMeasure: 130, quantity: 150, calories: 195 },
    { measure: 'hundredGrams', caloriesPerMeasure: 50, quantity: 1, calories: 1 },
    { measure: 'hundredGrams', caloriesPerMeasure: 49, quantity: 1, calories: 0 },
    { measure: 'hundredGrams', caloriesPerMeasure: 10_000, quantity: 10_000, calories: 1_000_000 },
  ])(
    '$measure: $caloriesPerMeasure kcal, quantity $quantity: $calories kcal',
    ({ calories, ...input }) => {
      expect(calculateEntryCalories(input)).toBe(calories);
    },
  );
});
