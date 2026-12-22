import { describe, expect, it } from 'vitest';

import { normalizeSearchParam } from './normalize-search-param';

describe('normalizeSearchParam', () => {
  it('returns a single value and undefined as they are', () => {
    expect(normalizeSearchParam('2026-12')).toBe('2026-12');
    expect(normalizeSearchParam(undefined)).toBeUndefined();
  });

  it('returns the first value of a repeated param', () => {
    expect(normalizeSearchParam(['2026-12', '2026-11'])).toBe('2026-12');
    expect(normalizeSearchParam([])).toBeUndefined();
  });
});
