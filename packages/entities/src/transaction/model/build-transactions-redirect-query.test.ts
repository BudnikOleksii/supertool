import { describe, expect, it } from 'vitest';

import { buildTransactionsRedirectQuery } from './build-transactions-redirect-query';

const FIRST_PAGE = 1;
const THIRD_PAGE = 3;
const SORTED_VIEW = { sortBy: 'amount', sortOrder: 'asc' } as const;

describe('buildTransactionsRedirectQuery', () => {
  it('needs no parameter for the first page without a view', () => {
    expect(buildTransactionsRedirectQuery(FIRST_PAGE)).toEqual({});
  });

  it('names a page after the first one', () => {
    expect(buildTransactionsRedirectQuery(THIRD_PAGE)).toEqual({ page: '3' });
  });

  it('always carries the sort of a view and leaves out the filters that are not set', () => {
    expect(buildTransactionsRedirectQuery(FIRST_PAGE, SORTED_VIEW)).toEqual({
      sortBy: 'amount',
      sortOrder: 'asc',
    });
  });

  it('carries every filter of a view', () => {
    const view = {
      ...SORTED_VIEW,
      type: 'expense',
      categoryId: 'category-1',
      search: 'honey',
    } as const;

    expect(buildTransactionsRedirectQuery(THIRD_PAGE, view)).toEqual({
      page: '3',
      ...view,
    });
  });
});
