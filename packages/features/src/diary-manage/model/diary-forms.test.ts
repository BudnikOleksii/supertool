import { describe, expect, it } from 'vitest';

import { NAME_MAX_LENGTH } from '@supertool/config/src/api-limits/validation';

import { buildEntryChangeBody, buildFoodBody } from './build-entry-body';

const LONGEST_NAME = 'a'.repeat(NAME_MAX_LENGTH);

describe('buildFoodBody', () => {
  it.each([
    [
      { calories: '0', name: '' },
      { calories: 0, name: '' },
    ],
    [
      { calories: ' 10000 ', name: ' Яблуко ' },
      { calories: 10_000, name: 'Яблуко' },
    ],
    [
      { calories: '80', name: LONGEST_NAME },
      { calories: 80, name: LONGEST_NAME },
    ],
  ])('sends %o as %o', (values, body) => {
    expect(buildFoodBody(values)).toEqual(body);
  });

  it.each(['', ' ', '10001', '-1', '1.5', '1,5', '1e3', 'abc'])(
    'refuses "%s" calories',
    (calories) => {
      expect(buildFoodBody({ calories, name: '' })).toBeNull();
    },
  );

  it('refuses a name that is too long', () => {
    expect(buildFoodBody({ calories: '80', name: `${LONGEST_NAME}a` })).toBeNull();
  });
});

describe('buildEntryChangeBody', () => {
  it.each([
    { measure: 'portion', quantity: '0.01', sent: 0.01 },
    { measure: 'portion', quantity: '1,5', sent: 1.5 },
    { measure: 'portion', quantity: ' 100 ', sent: 100 },
    { measure: 'hundredGrams', quantity: '1', sent: 1 },
    { measure: 'hundredGrams', quantity: '10000', sent: 10_000 },
  ] as const)('sends $measure "$quantity" as $sent', ({ measure, quantity, sent }) => {
    expect(buildEntryChangeBody({ measure, values: { quantity } })).toEqual({ quantity: sent });
  });

  it.each([
    ['portion', ''],
    ['portion', '0'],
    ['portion', '100.01'],
    ['portion', '1.555'],
    ['portion', '1,5,5'],
    ['hundredGrams', '0'],
    ['hundredGrams', '10001'],
    ['hundredGrams', '1.5'],
  ] as const)('refuses %s "%s"', (measure, quantity) => {
    expect(buildEntryChangeBody({ measure, values: { quantity } })).toBeNull();
  });

  it('sends the calories and the name of one-off food', () => {
    expect(
      buildEntryChangeBody({ measure: null, values: { calories: '90', name: 'Pear' } }),
    ).toEqual({ calories: 90, name: 'Pear' });
  });
});
