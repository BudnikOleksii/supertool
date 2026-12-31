import { describe, expect, it } from 'vitest';

import { parseWeekSearchParams } from './parse-week-search-params';

describe('parseWeekSearchParams', () => {
  it('reads the date of the address', () => {
    expect(parseWeekSearchParams({ date: '1999-12-27' })).toBe('1999-12-27');
  });

  it.each([undefined, '', '2026-02-30', 'monday'])('ignores %s', (date) => {
    expect(parseWeekSearchParams({ date })).toBeUndefined();
  });
});
