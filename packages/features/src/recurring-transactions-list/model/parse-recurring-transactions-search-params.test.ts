import { describe, expect, it } from 'vitest';

import { parseRecurringTransactionsSearchParams } from './parse-recurring-transactions-search-params';

describe('parseRecurringTransactionsSearchParams', () => {
  it.each(['active', 'paused', 'finished'])('reads the status %s', (status) => {
    expect(parseRecurringTransactionsSearchParams({ status })).toEqual({ status, page: 1 });
  });

  it.each([undefined, '', 'unknown'])('counts the status %j as all', (status) => {
    expect(parseRecurringTransactionsSearchParams({ status })).toEqual({
      status: undefined,
      page: 1,
    });
  });

  it('takes the first one of two statuses', () => {
    expect(parseRecurringTransactionsSearchParams({ status: ['paused', 'active'] }).status).toBe(
      'paused',
    );
  });

  it.each([
    { page: '3', expected: 3 },
    { page: '0', expected: 1 },
    { page: 'abc', expected: 1 },
  ])('reads the page $page as $expected', ({ page, expected }) => {
    expect(parseRecurringTransactionsSearchParams({ page }).page).toBe(expected);
  });
});
