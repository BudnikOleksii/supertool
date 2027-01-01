import { describe, expect, it } from 'vitest';

import { parseListQuery } from './parse-list-query';

const LIST_QUERY = {
  period: '2025-02',
  page: '3',
  type: 'expense',
  categoryId: 'food',
  search: 'coffee',
  sortBy: 'amount',
  sortOrder: 'asc',
};

describe('parseListQuery', () => {
  it('leads back to the month, the page and the view of the list', () => {
    expect(parseListQuery({ ...LIST_QUERY, copyFrom: 'transaction-1' })).toEqual(LIST_QUERY);
  });

  it('leads back to all months with the month from before', () => {
    const listQuery = { ...LIST_QUERY, allMonths: 'true' };

    expect(parseListQuery({ ...listQuery, copyFrom: 'transaction-1' })).toEqual(listQuery);
  });

  it.each(['false', '1'])('drops the mode with the value "%s"', (allMonths) => {
    expect(parseListQuery({ ...LIST_QUERY, allMonths })).toEqual(LIST_QUERY);
  });

  it('keeps the mode without a month that no list can show', () => {
    expect(parseListQuery({ period: '1999-12', allMonths: 'true' })).toEqual({
      allMonths: 'true',
      sortBy: 'date',
      sortOrder: 'desc',
    });
  });

  it('takes the first value of a repeated parameter', () => {
    expect(
      parseListQuery({ period: ['2025-02', '2025-03'], allMonths: ['true', 'false'] }),
    ).toEqual({ period: '2025-02', allMonths: 'true', sortBy: 'date', sortOrder: 'desc' });
  });

  it.each([{}, { period: '1999-12', page: '0' }, { period: 'soon', page: 'last' }])(
    'names no month and no page for %j',
    (searchParams) => {
      expect(parseListQuery(searchParams)).toEqual({ sortBy: 'date', sortOrder: 'desc' });
    },
  );
});
