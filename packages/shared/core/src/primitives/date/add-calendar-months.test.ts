import { describe, expect, it } from 'vitest';

import { addCalendarMonths } from './add-calendar-months';

describe('addCalendarMonths', () => {
  it.each([
    { date: '2027-01-31', monthCount: 0, expectedDate: '2027-01-31' },
    { date: '2027-01-05', monthCount: 1, expectedDate: '2027-02-05' },
    { date: '2027-01-31', monthCount: 1, expectedDate: '2027-02-28' },
    { date: '2027-01-31', monthCount: 2, expectedDate: '2027-03-31' },
    { date: '2027-01-31', monthCount: 3, expectedDate: '2027-04-30' },
    { date: '2028-01-31', monthCount: 1, expectedDate: '2028-02-29' },
    { date: '2026-12-31', monthCount: 2, expectedDate: '2027-02-28' },
    { date: '2026-11-15', monthCount: 1, expectedDate: '2026-12-15' },
    { date: '2026-12-15', monthCount: 1, expectedDate: '2027-01-15' },
    { date: '2028-02-29', monthCount: 12, expectedDate: '2029-02-28' },
    { date: '2028-02-29', monthCount: 48, expectedDate: '2032-02-29' },
    { date: '0100-01-31', monthCount: 1, expectedDate: '0100-02-28' },
  ])('$date plus $monthCount months is $expectedDate', ({ date, monthCount, expectedDate }) => {
    expect(addCalendarMonths(date, monthCount)).toBe(expectedDate);
  });
});
