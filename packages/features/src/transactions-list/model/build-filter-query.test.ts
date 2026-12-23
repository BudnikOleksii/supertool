import { describe, expect, it } from 'vitest';

import { buildFilterQuery } from './build-filter-query';

describe('buildFilterQuery', () => {
  it('sets a filter, keeps the other parameters and opens the first page', () => {
    expect(buildFilterQuery('period=2025-03&search=tea&page=3', { type: 'expense' })).toBe(
      'period=2025-03&search=tea&type=expense',
    );
  });

  it('removes a filter that has no value', () => {
    expect(
      buildFilterQuery('period=2025-03&type=expense&categoryId=food', { type: '', categoryId: '' }),
    ).toBe('period=2025-03');
  });
});
