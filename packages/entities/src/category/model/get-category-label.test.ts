import { describe, expect, it } from 'vitest';

import { getCategoryLabel } from './get-category-label';

describe('getCategoryLabel', () => {
  it('puts the parent before the name of a subcategory', () => {
    expect(getCategoryLabel({ categoryName: 'Groceries', categoryParentName: 'Food' })).toBe(
      'Food / Groceries',
    );
  });

  it.each([null, '', ' '])('returns the name alone when the parent is %j', (categoryParentName) => {
    expect(getCategoryLabel({ categoryName: 'Food', categoryParentName })).toBe('Food');
  });
});
