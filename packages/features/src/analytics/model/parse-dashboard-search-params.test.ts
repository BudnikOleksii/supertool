import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { parseDashboardSearchParams } from './parse-dashboard-search-params';

describe('parseDashboardSearchParams', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-15T12:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    ['dateFrom', { dateTo: '2024-12-20' }, { dateFrom: '2024-12-01', dateTo: '2024-12-20' }],
    ['dateTo', { dateFrom: '2024-02-10' }, { dateFrom: '2024-02-10', dateTo: '2024-02-29' }],
    [
      'an empty dateFrom',
      { dateFrom: '', dateTo: '2024-12-20' },
      { dateFrom: '2024-12-01', dateTo: '2024-12-20' },
    ],
  ])('fills %s in from the month of the other bound', (_name, searchParams, range) => {
    expect(parseDashboardSearchParams(searchParams).range).toEqual(range);
  });

  it.each([
    ['no bound', {}],
    ['two empty bounds', { dateFrom: '', dateTo: '' }],
    ['a malformed bound without the other', { dateFrom: '2025-2-1' }],
    ['a malformed bound next to a valid one', { dateFrom: '2025-2-1', dateTo: '2025-02-28' }],
    ['a bound outside the limits', { dateTo: '1999-12-31' }],
    ['a reversed range', { dateFrom: '2025-02-28', dateTo: '2025-02-01' }],
  ])('has no range for %s', (_name, searchParams) => {
    expect(parseDashboardSearchParams(searchParams).range).toBeUndefined();
  });
});
