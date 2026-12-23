import { describe, expect, it } from 'vitest';

import { checkIsNegativeAmount, checkIsZeroAmount } from './amount';

describe('checkIsZeroAmount', () => {
  it.each(['0', '0.00', '-0.00'])('accepts %s', (amount) => {
    expect(checkIsZeroAmount(amount)).toBe(true);
  });

  it.each(['0.01', '-0.01', '10.00', '', 'abc'])('rejects "%s"', (amount) => {
    expect(checkIsZeroAmount(amount)).toBe(false);
  });
});

describe('checkIsNegativeAmount', () => {
  it('knows a negative amount by its sign', () => {
    expect(checkIsNegativeAmount('-42.50')).toBe(true);
    expect(checkIsNegativeAmount('42.50')).toBe(false);
  });

  it('does not take a zero for a negative amount', () => {
    expect(checkIsNegativeAmount('-0.00')).toBe(false);
  });
});
