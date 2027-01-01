import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest';

import type { TransactionResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { TransactionsApi } from '@supertool/core/src/ports/backend-api';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import type { FetchTransactionsResult } from './fetch-transactions';

import { fetchTransactions } from './fetch-transactions';

const { redirect } = vi.hoisted(() => ({ redirect: vi.fn() }));

vi.mock('server-only', () => ({}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect }));

type FetchedTransaction = Extract<
  FetchTransactionsResult,
  { status: 'success' }
>['transactions']['data'][number];

const LOCALE = 'uk';
const MONTH_PAGE = { dateFrom: '2025-02-01', dateTo: '2025-02-28', page: 1, limit: 50 };
const LARGEST_AMOUNT = '999999999999.99';

const TRANSACTION: TransactionResponseDto = {
  id: 'transaction-1',
  date: '2025-02-03',
  type: 'expense',
  amount: LARGEST_AMOUNT,
  currency: 'UAH',
  note: '',
  categoryId: 'category-1',
  categoryName: 'Groceries',
  categoryParentName: null,
  createdAt: '2025-02-03T00:00:00.000Z',
  updatedAt: '2025-02-03T00:00:00.000Z',
};
const TRANSACTION_PAGE = { data: [TRANSACTION], meta: { page: 1, limit: 50, total: 1 } };

const findAll = vi.fn<TransactionsApi['findAll']>();
const TRANSACTIONS_API = createFakeBackendApi({ transactions: { findAll } }).transactions;

describe('fetchTransactions', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('returns the page of transactions', async () => {
    findAll.mockResolvedValue(TRANSACTION_PAGE);

    expect(await fetchTransactions(TRANSACTIONS_API, MONTH_PAGE, LOCALE)).toEqual({
      status: 'success',
      transactions: TRANSACTION_PAGE,
    });
  });

  it('sends only the filters that are set', async () => {
    findAll.mockResolvedValue(TRANSACTION_PAGE);

    await fetchTransactions(
      TRANSACTIONS_API,
      { ...MONTH_PAGE, type: 'expense', categoryId: undefined, search: 'honey' },
      LOCALE,
    );

    expect(findAll.mock.calls).toStrictEqual([
      [{ ...MONTH_PAGE, type: 'expense', search: 'honey' }],
    ]);
  });

  it('sends no dates when it gets none', async () => {
    findAll.mockResolvedValue(TRANSACTION_PAGE);

    await fetchTransactions(
      TRANSACTIONS_API,
      { dateFrom: undefined, dateTo: undefined, page: 1, limit: 50 },
      LOCALE,
    );

    expect(findAll.mock.calls).toStrictEqual([[{ page: 1, limit: 50 }]]);
  });

  it('keeps the amount the string that the API sent', async () => {
    findAll.mockResolvedValue(TRANSACTION_PAGE);

    const result = await fetchTransactions(TRANSACTIONS_API, MONTH_PAGE, LOCALE);

    expectTypeOf<FetchedTransaction['amount']>().toEqualTypeOf<string>();
    expect(result).toHaveProperty('transactions.data.0.amount', LARGEST_AMOUNT);
  });

  it('reports a failed read instead of an empty page', async () => {
    findAll.mockRejectedValue(
      new AppError({ code: UNKNOWN_ERROR_CODE, message: 'The API request failed' }),
    );

    expect(await fetchTransactions(TRANSACTIONS_API, MONTH_PAGE, LOCALE)).toEqual({
      status: 'error',
    });
    expect(redirect).not.toHaveBeenCalled();
  });

  it('sends a signed-out user to sign-in', async () => {
    findAll.mockRejectedValue(
      new AppError({ code: ErrorCode.Unauthorized, message: 'No session' }),
    );

    await fetchTransactions(TRANSACTIONS_API, MONTH_PAGE, LOCALE);

    expect(redirect).toHaveBeenCalledExactlyOnceWith({ href: '/sign-in', locale: LOCALE });
  });
});
