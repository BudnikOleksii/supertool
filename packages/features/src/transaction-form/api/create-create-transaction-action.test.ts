import { afterEach, describe, expect, it, vi } from 'vitest';

import type { TransactionResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { BackendApi } from '@supertool/core/src/ports/backend-api';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { createTransaction } from './create-create-transaction-action';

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

const create = vi.fn<BackendApi['transactions']['create']>();
const findAll = vi.fn<BackendApi['transactions']['findAll']>();
const PORTS = createFakeServerPorts({ backendApi: { transactions: { create, findAll } } });
const TRANSACTION = { id: 'transaction-1' } as unknown as TransactionResponseDto;

const mockTransactionsBefore = (total: number): void => {
  findAll.mockResolvedValue({ data: [], meta: { page: 1, limit: 1, total } });
};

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
const TRANSACTIONS_BEFORE_THIRD_PAGE = 120;

describe('createTransaction', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('maps an API NOT_FOUND error to an error ActionState', async () => {
    create.mockRejectedValue(
      new AppError({ code: ErrorCode.NotFound, message: 'Category not found' }),
    );

    const actual = await createTransaction(VALID_VALUES, LOCALE);

    expect(actual).toEqual({
      status: 'error',
      code: 'NOT_FOUND',
      message: 'Category not found',
    });
    expect(redirect).not.toHaveBeenCalled();
  });

  it('maps an API UNPROCESSABLE_ENTITY error to an error ActionState', async () => {
    create.mockRejectedValue(
      new AppError({
        code: ErrorCode.UnprocessableEntity,
        message: 'Category type does not match',
      }),
    );

    const actual = await createTransaction(VALID_VALUES, LOCALE);

    expect(actual).toEqual({
      status: 'error',
      code: 'UNPROCESSABLE_ENTITY',
      message: 'Category type does not match',
    });
  });

  it('returns a validation error without calling the API when input is invalid', async () => {
    const actual = await createTransaction({ ...VALID_VALUES, amount: '0' }, LOCALE);

    expect(actual).toEqual({ status: 'error', code: 'VALIDATION_ERROR' });
    expect(create).not.toHaveBeenCalled();
  });

  it('refuses a date that no list can show without calling the API', async () => {
    const actual = await createTransaction({ ...VALID_VALUES, date: '2205-03-25' }, LOCALE);

    expect(actual).toEqual({ status: 'error', code: 'VALIDATION_ERROR' });
    expect(create).not.toHaveBeenCalled();
  });

  it('revalidates and redirects to the created month on success', async () => {
    create.mockResolvedValue(TRANSACTION);
    mockTransactionsBefore(NO_TRANSACTIONS_BEFORE);

    await createTransaction(VALID_VALUES, LOCALE);

    expect(revalidatePath).toHaveBeenCalledWith('/transactions');
    expect(redirect).toHaveBeenCalledWith({
      href: { pathname: '/transactions', query: { period: '2025-02' } },
      locale: LOCALE,
    });
  });

  it('redirects to the page that holds a back-dated transaction', async () => {
    create.mockResolvedValue(TRANSACTION);
    mockTransactionsBefore(TRANSACTIONS_BEFORE_THIRD_PAGE);

    await createTransaction(VALID_VALUES, LOCALE);

    expect(findAll).toHaveBeenCalledWith({
      dateFrom: '2025-02-04',
      dateTo: '2025-02-28',
      page: 1,
      limit: 1,
    });
    expect(redirect).toHaveBeenCalledWith({
      href: { pathname: '/transactions', query: { period: '2025-02', page: '3' } },
      locale: LOCALE,
    });
  });
});
