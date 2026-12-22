import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { TransactionListResponseDto } from '@supertool/core/src/api-contract/types.gen';
import type { BackendApi } from '@supertool/core/src/ports/backend-api';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import { parseDashboardSearchParams } from './parse-dashboard-search-params';

vi.mock('server-only', () => ({}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect: vi.fn() }));

const findAll = vi.fn<BackendApi['transactions']['findAll']>();
const TRANSACTIONS_API = createFakeBackendApi({ transactions: { findAll } }).transactions;
const LOCALE = 'en';

const mockLatestTransactionDate = (date: string): void => {
  findAll.mockResolvedValue({ data: [{ date }] } as unknown as TransactionListResponseDto);
};

const CURRENT_MONTH = new Date('2026-06-15T12:00:00.000Z');

describe('parseDashboardSearchParams', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(CURRENT_MONTH);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('returns a valid explicit range verbatim without looking up the latest transaction', async () => {
    const actual = await parseDashboardSearchParams(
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
    const actual = await parseDashboardSearchParams(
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
    const actual = await parseDashboardSearchParams(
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

  it('falls back to the auto-fit month range when the window is reversed', async () => {
    mockLatestTransactionDate('2025-02-03');

    const actual = await parseDashboardSearchParams(
      TRANSACTIONS_API,
      {
        dateFrom: '2025-02-28',
        dateTo: '2025-02-01',
      },
      LOCALE,
    );

    expect(actual).toEqual({ dateFrom: '2025-02-01', dateTo: '2025-02-28', type: undefined });
  });

  it('falls back to the auto-fit month range when a date is malformed', async () => {
    mockLatestTransactionDate('2025-02-03');

    const actual = await parseDashboardSearchParams(
      TRANSACTIONS_API,
      {
        dateFrom: '2025-2-1',
        dateTo: '2025-02-28',
      },
      LOCALE,
    );

    expect(actual).toEqual({ dateFrom: '2025-02-01', dateTo: '2025-02-28', type: undefined });
  });

  it('defaults to the auto-fit month range when both dates are absent', async () => {
    mockLatestTransactionDate('2025-02-03');

    const actual = await parseDashboardSearchParams(TRANSACTIONS_API, {}, LOCALE);

    expect(actual).toEqual({ dateFrom: '2025-02-01', dateTo: '2025-02-28', type: undefined });
  });

  it('preserves the type filter even when the range falls back to the default', async () => {
    mockLatestTransactionDate('2025-02-03');

    const actual = await parseDashboardSearchParams(TRANSACTIONS_API, { type: 'expense' }, LOCALE);

    expect(actual).toEqual({ dateFrom: '2025-02-01', dateTo: '2025-02-28', type: 'expense' });
  });
});
