import { describe, expect, it } from 'vitest';

import { replaceDecimalComma } from './replace-decimal-comma';

describe('replaceDecimalComma', () => {
  it('replaces a decimal comma with a point', () => {
    expect(replaceDecimalComma('12,5')).toBe('12.5');
  });

  it.each(['12.5', '12'])('keeps "%s", which has no comma', (value) => {
    expect(replaceDecimalComma(value)).toBe(value);
  });

  it.each([
    ['1,234.50', '1.234.50'],
    ['1,2,3', '1.2,3'],
  ])('removes no mark of "%s"', (value, expected) => {
    expect(replaceDecimalComma(value)).toBe(expected);
  });
});
