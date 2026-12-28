import { describe, expect, it } from 'vitest';

import { addCalendarDays } from './add-calendar-days';

describe('addCalendarDays', () => {
  it.each([
    { date: '2027-01-10', dayCount: 0, expectedDate: '2027-01-10' },
    { date: '2027-01-10', dayCount: 5, expectedDate: '2027-01-15' },
    { date: '2027-01-31', dayCount: 1, expectedDate: '2027-02-01' },
    { date: '2026-12-31', dayCount: 1, expectedDate: '2027-01-01' },
    { date: '2027-02-28', dayCount: 1, expectedDate: '2027-03-01' },
    { date: '2028-02-28', dayCount: 1, expectedDate: '2028-02-29' },
    { date: '2028-02-28', dayCount: 2, expectedDate: '2028-03-01' },
    { date: '2026-12-21', dayCount: 14, expectedDate: '2027-01-04' },
    { date: '0100-01-01', dayCount: 365, expectedDate: '0101-01-01' },
  ])('$date plus $dayCount days is $expectedDate', ({ date, dayCount, expectedDate }) => {
    expect(addCalendarDays(date, dayCount)).toBe(expectedDate);
  });
});
