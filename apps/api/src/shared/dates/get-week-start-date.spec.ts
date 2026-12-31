import { describe, expect, it } from 'vitest';

import { getWeekStartDate } from './get-week-start-date';

describe('getWeekStartDate', () => {
  it.each([
    ['2026-12-28', '2026-12-28'],
    ['2026-12-31', '2026-12-28'],
    ['2027-01-03', '2026-12-28'],
    ['2027-01-04', '2027-01-04'],
    ['2000-01-01', '1999-12-27'],
  ])('starts the week of %s on Monday %s', (date, startDate) => {
    expect(getWeekStartDate(date)).toBe(startDate);
  });
});
