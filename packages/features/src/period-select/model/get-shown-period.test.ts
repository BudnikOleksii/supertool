import { describe, expect, it } from 'vitest';

import { getShownPeriod } from './get-shown-period';

const PERIOD = '2025-03';
const MAX_PERIOD = '2027-12';

describe('getShownPeriod', () => {
  it.each([
    ['the month of the latest query', 'period=2025-01', '2025-01'],
    ['the loaded month without one', 'type=expense', PERIOD],
    ['the loaded month for a malformed one', 'period=2025-13', PERIOD],
    ['the loaded month for one before the bounds', 'period=1999-12', PERIOD],
    ['the loaded month for one after the bounds', 'period=2028-01', PERIOD],
  ])('is %s', (_name, latestQuery, shownPeriod) => {
    expect(getShownPeriod({ latestQuery, period: PERIOD, maxPeriod: MAX_PERIOD })).toBe(
      shownPeriod,
    );
  });
});
