import { afterEach, describe, expect, it, vi } from 'vitest';

import type { TransactionListResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { TransactionsApi } from '@supertool/core/src/ports/backend-api';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import { fetchLatestTransactionDate } from './fetch-latest-transaction-date';

const { redirect } = vi.hoisted(() => ({ redirect: vi.fn() }));

vi.mock('server-only', () => ({}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect }));

const LOCALE = 'uk';

const findAll = vi.fn<TransactionsApi['findAll']>();
const TRANSACTIONS_API = createFakeBackendApi({ transactions: { findAll } }).transactions;

const createTransactionPage = (dateList: string[]): TransactionListResponseDto =>
  ({ data: dateList.map((date) => ({ date })) }) as unknown as TransactionListResponseDto;

describe('fetchLatestTransactionDate', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('asks for the newest transaction by date', async () => {
    findAll.mockResolvedValue(createTransactionPage(['2025-02-03']));

    expect(await fetchLatestTransactionDate(TRANSACTIONS_API, LOCALE)).toBe('2025-02-03');
    expect(findAll).toHaveBeenCalledExactlyOnceWith({
      page: 1,
      limit: 1,
      sortBy: 'date',
      sortOrder: 'desc',
    });
  });

  it('has no date when there is no transaction', async () => {
    findAll.mockResolvedValue(createTransactionPage([]));

    expect(await fetchLatestTransactionDate(TRANSACTIONS_API, LOCALE)).toBeNull();
  });

  it('has no date when the read failed', async () => {
    findAll.mockRejectedValue(
      new AppError({ code: UNKNOWN_ERROR_CODE, message: 'The API request failed' }),
    );

    expect(await fetchLatestTransactionDate(TRANSACTIONS_API, LOCALE)).toBeNull();
    expect(redirect).not.toHaveBeenCalled();
  });

  it('sends a signed-out user to sign-in', async () => {
    findAll.mockRejectedValue(
      new AppError({ code: ErrorCode.Unauthorized, message: 'No session' }),
    );

    await fetchLatestTransactionDate(TRANSACTIONS_API, LOCALE);

    expect(redirect).toHaveBeenCalledExactlyOnceWith({ href: '/sign-in', locale: LOCALE });
  });
});
