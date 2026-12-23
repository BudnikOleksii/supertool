import { describe, expect, it } from 'vitest';

import { formatPeriodLabel } from './format-period-label';

const DECEMBER_2024 = { year: 2024, month: 12 };

describe('formatPeriodLabel', () => {
  it.each([
    ['en', 'December 2024'],
    ['uk', 'Грудень 2024 р.'],
  ])('starts only the month name with a capital letter in %s', (locale, label) => {
    expect(formatPeriodLabel(DECEMBER_2024, locale)).toBe(label);
  });
});
