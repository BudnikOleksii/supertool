import { describe, expect, it } from 'vitest';

import { parseDiarySearchParams } from './parse-diary-search-params';

describe('parseDiarySearchParams', () => {
  it.each(['2000-01-01', '2026-12-30', '2999-01-01'])('keeps the day %s', (date) => {
    expect(parseDiarySearchParams({ date })).toBe(date);
  });

  it.each([undefined, '', '1999-12-31', '2026-02-30', '30.12.2026', 'today'])(
    'opens today for %s',
    (date) => {
      expect(parseDiarySearchParams({ date })).toBeUndefined();
    },
  );
});
