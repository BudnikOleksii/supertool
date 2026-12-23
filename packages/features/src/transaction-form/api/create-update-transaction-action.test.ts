import { afterEach, describe, expect, it, vi } from 'vitest';

import type { TransactionResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { BackendApi } from '@supertool/core/src/ports/backend-api';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { updateTransaction } from './create-update-transaction-action';

const { redirect, revalidatePath } = vi.hoisted(() => ({
  redirect: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('server-only', () => ({}));

vi.mock('next/cache', () => ({ revalidatePath }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect }));

vi.mock('@supertool/app-shell/src/composition/create-server-ports', () => ({
  createServerPorts: async () => PORTS,
}));

const update = vi.fn<BackendApi['transactions']['update']>();
const findAll = vi.fn<BackendApi['transactions']['findAll']>();
const PORTS = createFakeServerPorts({ backendApi: { transactions: { update, findAll } } });
const TRANSACTION = { id: 'transaction-1' } as unknown as TransactionResponseDto;

const mockTransactionsBefore = (total: number): void => {
  findAll.mockResolvedValue({ data: [], meta: { page: 1, limit: 1, total } });
};

const TRANSACTION_ID = 'transaction-1';

const VALID_VALUES = {
  type: 'expense' as const,
  amount: '12.50',
  currency: 'UAH' as const,
  categoryId: 'category-id',
  date: '2025-02-03',
  note: '',
};

const LOCALE = 'en';

const NO_TRANSACTIONS_BEFORE = 0;

describe('updateTransaction', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('forwards the transaction id and body to the update endpoint', async () => {
    update.mockResolvedValue(TRANSACTION);
    mockTransactionsBefore(NO_TRANSACTIONS_BEFORE);

    await updateTransaction(TRANSACTION_ID, VALID_VALUES, LOCALE);

    expect(update).toHaveBeenCalledWith(TRANSACTION_ID, {
      type: 'expense',
      amount: '12.50',
      currency: 'UAH',
      categoryId: 'category-id',
      date: '2025-02-03',
    });
  });

  it('maps an API NOT_FOUND error to an error ActionState', async () => {
    update.mockRejectedValue(
      new AppError({ code: ErrorCode.NotFound, message: 'Transaction not found' }),
    );

    const actual = await updateTransaction(TRANSACTION_ID, VALID_VALUES, LOCALE);

    expect(actual).toEqual({
      status: 'error',
      code: 'NOT_FOUND',
      message: 'Transaction not found',
    });
    expect(redirect).not.toHaveBeenCalled();
  });

  it('maps an API UNPROCESSABLE_ENTITY error to an error ActionState', async () => {
    update.mockRejectedValue(
      new AppError({
        code: ErrorCode.UnprocessableEntity,
        message: 'Category type does not match',
      }),
    );

    const actual = await updateTransaction(TRANSACTION_ID, VALID_VALUES, LOCALE);

    expect(actual).toEqual({
      status: 'error',
      code: 'UNPROCESSABLE_ENTITY',
      message: 'Category type does not match',
    });
  });

  it('returns a validation error without calling the API when input is invalid', async () => {
    const actual = await updateTransaction(
      TRANSACTION_ID,
      { ...VALID_VALUES, amount: '0' },
      LOCALE,
    );

    expect(actual).toEqual({ status: 'error', code: 'VALIDATION_ERROR' });
    expect(update).not.toHaveBeenCalled();
  });

  it('refuses a date that no list can show without calling the API', async () => {
    const actual = await updateTransaction(
      TRANSACTION_ID,
      { ...VALID_VALUES, date: '1999-12-31' },
      LOCALE,
    );

    expect(actual).toEqual({ status: 'error', code: 'VALIDATION_ERROR' });
    expect(update).not.toHaveBeenCalled();
  });

  it('revalidates and redirects to the transaction month on success', async () => {
    update.mockResolvedValue(TRANSACTION);
    mockTransactionsBefore(NO_TRANSACTIONS_BEFORE);

    await updateTransaction(TRANSACTION_ID, VALID_VALUES, LOCALE);

    expect(revalidatePath).toHaveBeenCalledWith('/transactions');
    expect(redirect).toHaveBeenCalledWith({
      href: { pathname: '/transactions', query: { period: '2025-02' } },
      locale: LOCALE,
    });
  });
});
