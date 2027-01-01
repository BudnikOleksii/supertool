import { describe, expect, it } from 'vitest';

import { checkAreGramsValid, checkArePortionsValid } from './check-quantity';

describe('the text of a quantity', () => {
  it.each(['0.01', '1', '1.5', '99.99', '100'])('accepts %s portions', (value) => {
    expect(checkArePortionsValid(value)).toBe(true);
  });

  it.each(['', '0', '-1', '1.555', '1,5', '100.01', '1e1', 'two'])(
    'refuses %j portions',
    (value) => {
      expect(checkArePortionsValid(value)).toBe(false);
    },
  );

  it.each(['1', '150', '10000'])('accepts %s grams', (value) => {
    expect(checkAreGramsValid(value)).toBe(true);
  });

  it.each(['', '0', '-5', '1.5', '10001', '1e3', 'many'])('refuses %j grams', (value) => {
    expect(checkAreGramsValid(value)).toBe(false);
  });
});
