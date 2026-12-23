import { describe, expect, it } from 'vitest';

import { buildTransactionsRedirectQuery } from './build-transactions-redirect-query';
import { parseTransactionViewParams } from './parse-transaction-view-params';

const FIRST_PAGE = 1;
const DEFAULT_VIEW = { sortBy: 'date', sortOrder: 'desc' };

describe('parseTransactionViewParams', () => {
  it('reads back the view that the query builder wrote', () => {
    const view = {
      type: 'expense',
      categoryId: 'category-1',
      search: 'honey',
      sortBy: 'amount',
      sortOrder: 'asc',
    } as const;

    expect(parseTransactionViewParams(buildTransactionsRedirectQuery(FIRST_PAGE, view))).toEqual(
      view,
    );
  });

  it('shows everything newest first without parameters', () => {
    expect(parseTransactionViewParams({})).toEqual(DEFAULT_VIEW);
  });

  it('ignores values that no view knows', () => {
    expect(
      parseTransactionViewParams({
        type: 'transfer',
        categoryId: ' ',
        search: ' ',
        sortBy: 'name',
        sortOrder: 'sideways',
      }),
    ).toEqual(DEFAULT_VIEW);
  });
});
