import { describe, expect, it } from 'vitest';

import type { CategoryResponseDto } from '@supertool/core/src/api-contract/types.gen';

import { getStaleCategoryId } from './get-stale-category-id';

const FOOD: CategoryResponseDto = {
  id: 'food',
  name: 'Food',
  type: 'expense',
  parentId: null,
  monthlyLimit: null,
  createdAt: '2025-02-03T00:00:00.000Z',
  updatedAt: '2025-02-03T00:00:00.000Z',
};

describe('getStaleCategoryId', () => {
  it.each([{}, { categoryId: 'food' }, { categoryId: 'food', type: 'expense' as const }])(
    'finds nothing stale in %j',
    (view) => {
      expect(getStaleCategoryId([FOOD], view)).toBeUndefined();
    },
  );

  it.each([{ categoryId: 'deleted' }, { categoryId: 'food', type: 'income' as const }])(
    'names the category of %j',
    (view) => {
      expect(getStaleCategoryId([FOOD], view)).toBe(view.categoryId);
    },
  );
});
