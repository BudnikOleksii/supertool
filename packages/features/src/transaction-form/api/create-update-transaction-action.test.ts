import { afterEach, describe, expect, it, vi } from 'vitest';

import type { TransactionResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { BackendApi } from '@supertool/core/src/ports/backend-api';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import type { UpdateTransactionInput } from './create-update-transaction-action';

import { createUpdateTransactionAction } from './create-update-transaction-action';

const { redirect, revalidatePath } = vi.hoisted(() => ({
  redirect: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('server-only', () => ({}));

vi.mock('next/cache', () => ({ revalidatePath }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect }));

const update = vi.fn<BackendApi['transactions']['update']>();
const findAll = vi.fn<BackendApi['transactions']['findAll']>();
const updateTransaction = createUpdateTransactionAction(
  createFakeServerPorts({ backendApi: { transactions: { update, findAll } } }),
);
const TRANSACTION = { id: 'transaction-1' } as unknown as TransactionResponseDto;

const VALID_VALUES = {
  type: 'expense' as const,
  amount: '12.50',
  currency: 'UAH' as const,
  categoryId: 'category-id',
  date: '2025-02-03',
  note: '',
};

const INPUT: UpdateTransactionInput = {
  id: 'transaction-1',
  values: VALID_VALUES,
  view: { type: 'expense', sortBy: 'amount', sortOrder: 'asc' },
  listPeriod: { isAllMonths: false, period: '2024-11' },
  locale: 'en',
};

const mockSavedList = (): void => {
  update.mockResolvedValue(TRANSACTION);
  findAll.mockResolvedValue({ data: [TRANSACTION], meta: { page: 1, limit: 50, total: 1 } });
};

describe('createUpdateTransactionAction', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('forwards the transaction id and body to the update endpoint', async () => {
    mockSavedList();

    await updateTransaction(INPUT);

    expect(update).toHaveBeenCalledWith('transaction-1', {
      type: 'expense',
      amount: '12.50',
      currency: 'UAH',
      categoryId: 'category-id',
      date: '2025-02-03',
    });
  });

  it('sends an amount typed with a comma as a string with a point', async () => {
    mockSavedList();

    await updateTransaction({ ...INPUT, values: { ...VALID_VALUES, amount: '12,5' } });

    expect(update).toHaveBeenCalledExactlyOnceWith('transaction-1', {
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

    const actual = await updateTransaction(INPUT);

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

    const actual = await updateTransaction(INPUT);

    expect(actual).toEqual({
      status: 'error',
      code: 'UNPROCESSABLE_ENTITY',
      message: 'Category type does not match',
    });
  });

  it('returns a validation error without calling the API when input is invalid', async () => {
    const actual = await updateTransaction({
      ...INPUT,
      values: { ...VALID_VALUES, amount: '0' },
    });

    expect(actual).toEqual({ status: 'error', code: 'VALIDATION_ERROR' });
    expect(update).not.toHaveBeenCalled();
  });

  it('refuses a date that no list can show without calling the API', async () => {
    const actual = await updateTransaction({
      ...INPUT,
      values: { ...VALID_VALUES, date: '1999-12-31' },
    });

    expect(actual).toEqual({ status: 'error', code: 'VALIDATION_ERROR' });
    expect(update).not.toHaveBeenCalled();
  });

  it('refreshes the list and opens the month of the transaction in the same view', async () => {
    mockSavedList();

    await updateTransaction(INPUT);

    expect(revalidatePath).toHaveBeenCalledWith('/transactions');
    expect(redirect).toHaveBeenCalledWith({
      href: {
        pathname: '/transactions',
        query: { period: '2025-02', type: 'expense', sortBy: 'amount', sortOrder: 'asc' },
      },
      locale: 'en',
    });
  });

  it('opens all months with the month from before when the form was opened from there', async () => {
    mockSavedList();

    await updateTransaction({ ...INPUT, listPeriod: { isAllMonths: true, period: '2024-11' } });

    expect(redirect).toHaveBeenCalledExactlyOnceWith({
      href: {
        pathname: '/transactions',
        query: {
          period: '2024-11',
          allMonths: 'true',
          type: 'expense',
          sortBy: 'amount',
          sortOrder: 'asc',
        },
      },
      locale: 'en',
    });
  });
});
