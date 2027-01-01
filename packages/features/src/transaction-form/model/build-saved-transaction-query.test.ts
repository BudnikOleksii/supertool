import { describe, expect, it } from 'vitest';

import { buildSavedTransactionQuery } from './build-saved-transaction-query';

const DATE = '2024-03-08';
const VIEW = { type: 'expense', search: 'coffee', sortBy: 'amount', sortOrder: 'asc' } as const;

describe('buildSavedTransactionQuery', () => {
  it.each([
    {
      place: 'the month of the date, not the one of the list',
      listPeriod: { isAllMonths: false, period: '2025-02' },
      page: 1,
      query: { period: '2024-03' },
    },
    {
      place: 'a later page of the month',
      listPeriod: { isAllMonths: false },
      page: 2,
      query: { period: '2024-03', page: '2' },
    },
    {
      place: 'all months with the month from before',
      listPeriod: { isAllMonths: true, period: '2025-02' },
      page: 1,
      query: { period: '2025-02', allMonths: 'true' },
    },
    {
      place: 'a later page of all months without a month',
      listPeriod: { isAllMonths: true },
      page: 3,
      query: { allMonths: 'true', page: '3' },
    },
  ])('names $place in the same view', ({ listPeriod, page, query }) => {
    expect(buildSavedTransactionQuery({ date: DATE, listPeriod, view: VIEW, page })).toStrictEqual({
      ...query,
      ...VIEW,
    });
  });
});
