import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { TransactionListResponseDto } from '@supertool/core/src/api-contract/types.gen';
import type { TransactionsApi } from '@supertool/core/src/ports/backend-api';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import { resolveDefaultPeriod } from './resolve-default-period';

vi.mock('server-only', () => ({}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect: vi.fn() }));

const findAll = vi.fn<TransactionsApi['findAll']>();
const TRANSACTIONS_API = createFakeBackendApi({ transactions: { findAll } }).transactions;
const LOCALE = 'en';

const mockLatestTransactionDate = (date: string | null): void => {
  const data = date === null ? [] : [{ date }];
  findAll.mockResolvedValue({ data } as unknown as TransactionListResponseDto);
};

const CURRENT_MONTH = new Date('2026-06-15T12:00:00.000Z');

describe('resolveDefaultPeriod', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(CURRENT_MONTH);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('returns a valid URL period verbatim without looking up the latest transaction', async () => {
    const actual = await resolveDefaultPeriod(TRANSACTIONS_API, '2026-06', LOCALE);

    expect(actual).toBe('2026-06');
    expect(findAll).not.toHaveBeenCalled();
  });

  it('auto-fits to the latest transaction month when no URL period is present', async () => {
    mockLatestTransactionDate('2025-02-03');

    expect(await resolveDefaultPeriod(TRANSACTIONS_API, undefined, LOCALE)).toBe('2025-02');
  });

  it.each(['not-a-period', '1999-12', '2028-01'])(
    'auto-fits to the latest transaction month when the URL period is %s',
    async (rawPeriod) => {
      mockLatestTransactionDate('2025-02-03');

      expect(await resolveDefaultPeriod(TRANSACTIONS_API, rawPeriod, LOCALE)).toBe('2025-02');
    },
  );

  it.each(['', '03.02.2025'])(
    'fails for the latest date "%s" instead of opening the current month',
    async (date) => {
      mockLatestTransactionDate(date);

      await expect(resolveDefaultPeriod(TRANSACTIONS_API, undefined, LOCALE)).rejects.toThrow(
        `got "${date}"`,
      );
    },
  );

  it.each(['2000-01', '2027-12'])('accepts the URL period %s at the bound', async (rawPeriod) => {
    expect(await resolveDefaultPeriod(TRANSACTIONS_API, rawPeriod, LOCALE)).toBe(rawPeriod);
    expect(findAll).not.toHaveBeenCalled();
  });

  it.each([
    ['is in the current month', '2026-06-01'],
    ['is in the future', '2027-09-20'],
    ['is before the bounds', '1999-12-31'],
    ['does not exist', null],
  ])('opens the current month when the latest transaction %s', async (_name, date) => {
    mockLatestTransactionDate(date);

    expect(await resolveDefaultPeriod(TRANSACTIONS_API, undefined, LOCALE)).toBe('2026-06');
  });
});
