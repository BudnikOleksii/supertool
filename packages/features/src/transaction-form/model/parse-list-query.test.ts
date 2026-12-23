import { describe, expect, it } from 'vitest';

import { parseListQuery } from './parse-list-query';

describe('parseListQuery', () => {
  it('leads back to the month, the page and the view of the list', () => {
    const listQuery = {
      period: '2025-02',
      page: '3',
      type: 'expense',
      categoryId: 'food',
      search: 'coffee',
      sortBy: 'amount',
      sortOrder: 'asc',
    };

    expect(parseListQuery({ ...listQuery, copyFrom: 'transaction-1' })).toEqual(listQuery);
  });

  it.each([{}, { period: '1999-12', page: '0' }, { period: 'soon', page: 'last' }])(
    'names no month and no page for %j',
    (searchParams) => {
      expect(parseListQuery(searchParams)).toEqual({ sortBy: 'date', sortOrder: 'desc' });
    },
  );
});
