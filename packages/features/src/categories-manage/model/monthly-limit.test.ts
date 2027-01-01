import { describe, expect, it } from 'vitest';

import type { CategoryFormValues } from './category-form-schema';

import { getLimitChange, getLimitCurrency } from './monthly-limit';

const STORED_LIMIT = { amount: '5000.00', currency: 'UAH' } as const;

const SAME_AMOUNT_LIST = ['5000.00', '5000', '05000', '5000,0', ' 5000 '];
const OTHER_AMOUNT_LIST = ['6000', '5000.001', 'abc', ''];

const VALUES: CategoryFormValues = {
  name: 'Food',
  type: 'expense',
  parentId: '',
  monthlyLimit: '6000',
};

describe('getLimitCurrency', () => {
  it.each(SAME_AMOUNT_LIST)('names the stored currency for the unchanged amount "%s"', (text) => {
    expect(getLimitCurrency({ text, storedLimit: STORED_LIMIT, defaultCurrency: 'USD' })).toBe(
      'UAH',
    );
  });

  it.each(OTHER_AMOUNT_LIST)('names the default currency for the changed text "%s"', (text) => {
    expect(getLimitCurrency({ text, storedLimit: STORED_LIMIT, defaultCurrency: 'USD' })).toBe(
      'USD',
    );
  });

  it('names the default currency when there is no stored limit', () => {
    expect(getLimitCurrency({ text: '', storedLimit: null, defaultCurrency: 'USD' })).toBe('USD');
  });

  it('names only a stored currency without a default one', () => {
    expect(
      getLimitCurrency({ text: '5000.00', storedLimit: STORED_LIMIT, defaultCurrency: null }),
    ).toBe('UAH');
    expect(getLimitCurrency({ text: '', storedLimit: null, defaultCurrency: null })).toBeNull();
  });
});

describe('getLimitChange', () => {
  it('is the typed amount in the default currency', () => {
    expect(
      getLimitChange({ values: VALUES, storedLimit: STORED_LIMIT, defaultCurrency: 'USD' }),
    ).toEqual({ amount: '6000.00', currency: 'USD' });
    expect(
      getLimitChange({
        values: { ...VALUES, monthlyLimit: '1200,5' },
        storedLimit: null,
        defaultCurrency: 'UAH',
      }),
    ).toEqual({ amount: '1200.50', currency: 'UAH' });
  });

  it.each(['', '  '])('is null when the stored limit was cleared to "%s"', (monthlyLimit) => {
    expect(
      getLimitChange({
        values: { ...VALUES, monthlyLimit },
        storedLimit: STORED_LIMIT,
        defaultCurrency: 'UAH',
      }),
    ).toBeNull();
  });

  it.each(['', '  '])(
    'is nothing for the empty text "%s" without a stored limit',
    (monthlyLimit) => {
      expect(
        getLimitChange({
          values: { ...VALUES, monthlyLimit },
          storedLimit: null,
          defaultCurrency: 'UAH',
        }),
      ).toBeUndefined();
    },
  );

  it.each(SAME_AMOUNT_LIST)('is nothing for the unchanged amount "%s"', (monthlyLimit) => {
    for (const defaultCurrency of ['UAH', 'USD'] as const) {
      expect(
        getLimitChange({
          values: { ...VALUES, monthlyLimit },
          storedLimit: STORED_LIMIT,
          defaultCurrency,
        }),
      ).toBeUndefined();
    }
  });

  it.each([
    ['an income category', { type: 'income' }, 'UAH'],
    ['a category with a parent', { parentId: 'food' }, 'UAH'],
    ['a user without a default currency', {}, null],
  ] as const)('is nothing for %s', (_name, override, defaultCurrency) => {
    expect(
      getLimitChange({
        values: { ...VALUES, ...override },
        storedLimit: STORED_LIMIT,
        defaultCurrency,
      }),
    ).toBeUndefined();
  });
});
