import { afterEach, describe, expect, it, vi } from 'vitest';

import type { TransactionResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { TransactionsApi } from '@supertool/core/src/ports/backend-api';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import { fetchTransaction } from './fetch-transaction';

const { redirect } = vi.hoisted(() => ({ redirect: vi.fn() }));

vi.mock('server-only', () => ({}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect }));

const TRANSACTION = { id: 'transaction-1' } as unknown as TransactionResponseDto;

const findOne = vi.fn<TransactionsApi['findOne']>();
const TRANSACTIONS_API = createFakeBackendApi({ transactions: { findOne } }).transactions;

const readTransaction = () => fetchTransaction(TRANSACTIONS_API, 'transaction-1', 'en');

describe('fetchTransaction', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('returns the transaction', async () => {
    findOne.mockResolvedValue(TRANSACTION);

    expect(await readTransaction()).toEqual({ status: 'success', transaction: TRANSACTION });
    expect(findOne).toHaveBeenCalledExactlyOnceWith('transaction-1');
  });

  it('tells a missing transaction from a failed read', async () => {
    findOne.mockRejectedValue(new AppError({ code: ErrorCode.NotFound, message: 'Not found' }));
    expect(await readTransaction()).toEqual({ status: 'notFound' });

    findOne.mockRejectedValue(new AppError({ code: UNKNOWN_ERROR_CODE, message: 'Down' }));
    expect(await readTransaction()).toEqual({ status: 'error' });
    expect(redirect).not.toHaveBeenCalled();
  });

  it('sends a signed-out user to sign-in', async () => {
    findOne.mockRejectedValue(
      new AppError({ code: ErrorCode.Unauthorized, message: 'No session' }),
    );

    await readTransaction();

    expect(redirect).toHaveBeenCalledExactlyOnceWith({ href: '/sign-in', locale: 'en' });
  });
});
