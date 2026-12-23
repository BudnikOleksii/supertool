import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { TransactionListResponseDto } from '@supertool/core/src/api-contract/types.gen';
import type { BackendApi } from '@supertool/core/src/ports/backend-api';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import { resolveDashboardSearchParams } from './resolve-dashboard-search-params';

vi.mock('server-only', () => ({}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect: vi.fn() }));

const findAll = vi.fn<BackendApi['transactions']['findAll']>();
const TRANSACTIONS_API = createFakeBackendApi({ transactions: { findAll } }).transactions;
const LOCALE = 'en';

const mockLatestTransactionDate = (date: string): void => {
  findAll.mockResolvedValue({ data: [{ date }] } as unknown as TransactionListResponseDto);
};

const CURRENT_MONTH = new Date('2026-06-15T12:00:00.000Z');

describe('resolveDashboardSearchParams', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(CURRENT_MONTH);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('returns a valid explicit range verbatim without looking up the latest transaction', async () => {
    const actual = await resolveDashboardSearchParams(
      TRANSACTIONS_API,
      {
        dateFrom: '2025-02-01',
        dateTo: '2025-02-28',
      },
      LOCALE,
    );

    expect(actual).toEqual({ dateFrom: '2025-02-01', dateTo: '2025-02-28', type: undefined });
    expect(findAll).not.toHaveBeenCalled();
  });

  it('parses a known transaction type from the URL', async () => {
    const actual = await resolveDashboardSearchParams(
      TRANSACTIONS_API,
      {
        dateFrom: '2025-02-01',
        dateTo: '2025-02-28',
        type: 'income',
      },
      LOCALE,
    );

    expect(actual.type).toBe('income');
  });

  it('drops an unknown transaction type to undefined', async () => {
    const actual = await resolveDashboardSearchParams(
      TRANSACTIONS_API,
      {
        dateFrom: '2025-02-01',
        dateTo: '2025-02-28',
        type: 'transfer',
      },
      LOCALE,
    );

    expect(actual.type).toBeUndefined();
  });

  it('defaults to the auto-fit month range when both dates are absent', async () => {
    mockLatestTransactionDate('2025-02-03');

    const actual = await resolveDashboardSearchParams(TRANSACTIONS_API, {}, LOCALE);

    expect(actual).toEqual({ dateFrom: '2025-02-01', dateTo: '2025-02-28', type: undefined });
  });

  it('preserves the type filter even when the range falls back to the default', async () => {
    mockLatestTransactionDate('2025-02-03');

    const actual = await resolveDashboardSearchParams(
      TRANSACTIONS_API,
      { type: 'expense' },
      LOCALE,
    );

    expect(actual).toEqual({ dateFrom: '2025-02-01', dateTo: '2025-02-28', type: 'expense' });
  });

  it.each([
    ['is reversed', '2025-02-28', '2025-02-01'],
    ['has a malformed date', '2025-2-1', '2025-02-28'],
    ['starts before January 2000', '1999-12-31', '2000-01-31'],
    ['ends after December of next year', '2027-12-01', '2028-01-01'],
    ['is before the bounds', '1995-03-01', '1995-03-31'],
    ['is after the bounds', '2099-03-01', '2099-03-31'],
  ])(
    'falls back to the auto-fit month range when the window %s',
    async (_name, dateFrom, dateTo) => {
      mockLatestTransactionDate('2025-02-03');

      const actual = await resolveDashboardSearchParams(
        TRANSACTIONS_API,
        { dateFrom, dateTo },
        LOCALE,
      );

      expect(actual).toEqual({ dateFrom: '2025-02-01', dateTo: '2025-02-28', type: undefined });
    },
  );

  it('accepts a range that touches both bounds', async () => {
    const range = { dateFrom: '2000-01-01', dateTo: '2027-12-31' };

    const actual = await resolveDashboardSearchParams(TRANSACTIONS_API, range, LOCALE);

    expect(actual).toEqual({ ...range, type: undefined });
    expect(findAll).not.toHaveBeenCalled();
  });
});
