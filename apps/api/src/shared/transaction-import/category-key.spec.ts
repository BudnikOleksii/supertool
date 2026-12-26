import { describe, expect, it } from 'vitest';

import { buildMainCategoryKey, buildSubcategoryKey } from './category-key';

describe('buildMainCategoryKey', () => {
  it('is equal for the same name and type only', () => {
    const key = buildMainCategoryKey({ name: 'Gifts', type: 'expense' });

    expect(buildMainCategoryKey({ name: 'Gifts', type: 'expense' })).toBe(key);
    expect(buildMainCategoryKey({ name: 'Gifts', type: 'income' })).not.toBe(key);
    expect(buildMainCategoryKey({ name: 'gifts', type: 'expense' })).not.toBe(key);
  });
});

describe('buildSubcategoryKey', () => {
  it('is equal for the same parent, name and type only', () => {
    const key = buildSubcategoryKey({ parent: 'Food', name: 'Other', type: 'expense' });

    expect(buildSubcategoryKey({ parent: 'Food', name: 'Other', type: 'expense' })).toBe(key);
    expect(buildSubcategoryKey({ parent: 'Transport', name: 'Other', type: 'expense' })).not.toBe(
      key,
    );
    expect(buildSubcategoryKey({ parent: 'Food', name: 'Other', type: 'income' })).not.toBe(key);
  });

  it.each([' ', ',', '/', '|', '"', '","', '\\', '\u001f', '\n'])(
    'keeps names apart that a join with %j would mix up',
    (separator) => {
      const splitInParent = buildSubcategoryKey({
        parent: `a${separator}b`,
        name: 'c',
        type: 'expense',
      });
      const splitInName = buildSubcategoryKey({
        parent: 'a',
        name: `b${separator}c`,
        type: 'expense',
      });

      expect(splitInParent).not.toBe(splitInName);
    },
  );
});
