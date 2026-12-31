import { describe, expect, it } from 'vitest';

import { compareWithLimit } from './compare-with-limit';

describe('compareWithLimit', () => {
  it.each([
    { calories: 1400, dailyLimit: 2000, result: { status: 'within', difference: 600 } },
    { calories: 2000, dailyLimit: 2000, result: { status: 'within', difference: 0 } },
    { calories: 2001, dailyLimit: 2000, result: { status: 'over', difference: 1 } },
    { calories: 2001, dailyLimit: null, result: { status: 'none' } },
  ])('$calories of $dailyLimit', ({ calories, dailyLimit, result }) => {
    expect(compareWithLimit(calories, dailyLimit)).toEqual(result);
  });
});
