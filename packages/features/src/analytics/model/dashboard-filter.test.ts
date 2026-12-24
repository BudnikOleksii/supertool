import { describe, expect, it } from 'vitest';

import { getNextDashboardFilter } from './dashboard-filter';

const FEBRUARY = { dateFrom: '2025-02-01', dateTo: '2025-02-28' };
const DEFAULT_FILTER = { ...FEBRUARY, type: undefined, query: '' };

describe('getNextDashboardFilter', () => {
  it('shows the changed range and writes it to the query', () => {
    const range = { dateFrom: '2025-01-15', dateTo: '2025-02-28' };

    expect(getNextDashboardFilter(DEFAULT_FILTER, range)).toEqual({
      ...range,
      type: undefined,
      query: 'dateFrom=2025-01-15&dateTo=2025-02-28',
    });
  });

  it('shows the month of the other date in place of a cleared one', () => {
    const change = { dateFrom: undefined, dateTo: '2024-12-20' };

    expect(getNextDashboardFilter(DEFAULT_FILTER, change)).toEqual({
      dateFrom: '2024-12-01',
      dateTo: '2024-12-20',
      type: undefined,
      query: 'dateTo=2024-12-20',
    });
  });

  it('keeps the shown range when only the type changes', () => {
    expect(getNextDashboardFilter(DEFAULT_FILTER, { type: 'income' })).toEqual({
      ...FEBRUARY,
      type: 'income',
      query: 'type=income',
    });
  });
});
