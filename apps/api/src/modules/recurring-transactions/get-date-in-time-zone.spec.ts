import { describe, expect, it } from 'vitest';

import { getDateInTimeZone } from './get-date-in-time-zone';

describe('getDateInTimeZone', () => {
  it.each([
    ['2026-12-31T22:30:00Z', 'Europe/Kyiv', '2027-01-01'],
    ['2026-12-31T22:30:00Z', 'America/New_York', '2026-12-31'],
    ['2027-01-14T22:00:00Z', 'Europe/Kyiv', '2027-01-15'],
    ['2027-01-15T21:59:59Z', 'Europe/Kyiv', '2027-01-15'],
    ['2027-01-15T22:00:00Z', 'Europe/Kyiv', '2027-01-16'],
    ['2027-07-14T21:00:00Z', 'Europe/Kyiv', '2027-07-15'],
    ['2027-07-15T20:59:59Z', 'Europe/Kyiv', '2027-07-15'],
    ['2027-07-15T21:00:00Z', 'Europe/Kyiv', '2027-07-16'],
  ])('the moment %s in %s is the day %s', (moment, timeZone, expectedDate) => {
    expect(getDateInTimeZone({ now: new Date(moment), timeZone })).toBe(expectedDate);
  });
});
