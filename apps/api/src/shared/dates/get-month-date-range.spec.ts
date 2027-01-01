import { describe, expect, it } from 'vitest';

import { getMonthDateRange } from './get-month-date-range';

describe('getMonthDateRange', () => {
  it.each([
    ['2027-01-15', '2027-01-01', '2027-01-31'],
    ['2027-01-31', '2027-01-01', '2027-01-31'],
    ['2027-04-30', '2027-04-01', '2027-04-30'],
    ['2027-02-01', '2027-02-01', '2027-02-28'],
    ['2028-02-10', '2028-02-01', '2028-02-29'],
    ['2026-12-31', '2026-12-01', '2026-12-31'],
  ])('gives the whole month of %s', (date, dateFrom, dateTo) => {
    expect(getMonthDateRange(date)).toEqual({ dateFrom, dateTo });
  });
});
