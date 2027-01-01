import { afterEach, describe, expect, it, vi } from 'vitest';

import type { TransactionResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { BackendApi } from '@supertool/core/src/ports/backend-api';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import type { CreateTransactionInput } from './create-create-transaction-action';

import { createCreateTransactionAction } from './create-create-transaction-action';

const { redirect, revalidatePath } = vi.hoisted(() => ({
  redirect: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('server-only', () => ({}));

vi.mock('next/cache', () => ({ revalidatePath }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect }));

const create = vi.fn<BackendApi['transactions']['create']>();
const findAll = vi.fn<BackendApi['transactions']['findAll']>();
const createTransaction = createCreateTransactionAction(
  createFakeServerPorts({ backendApi: { transactions: { create, findAll } } }),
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

const INPUT: CreateTransactionInput = {
  values: VALID_VALUES,
  view: { type: 'expense', sortBy: 'amount', sortOrder: 'asc' },
  listPeriod: { isAllMonths: false, period: '2024-11' },
  locale: 'en',
  afterSave: 'openList',
};

const STAY_INPUT: CreateTransactionInput = { ...INPUT, afterSave: 'stayInForm' };

const CREATED_TRANSACTION: TransactionResponseDto = {
  id: 'transaction-1',
  type: 'expense',
  amount: '12.50',
  currency: 'UAH',
  date: '2025-02-03',
  note: '',
  categoryId: 'category-id',
  categoryName: 'Taxi',
  categoryParentName: 'Transport',
  createdAt: '2025-02-03T00:00:00.000Z',
  updatedAt: '2025-02-03T00:00:00.000Z',
};

const mockSavedList = (): void => {
  create.mockResolvedValue(TRANSACTION);
  findAll.mockResolvedValue({ data: [TRANSACTION], meta: { page: 1, limit: 50, total: 1 } });
};

describe('createCreateTransactionAction', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('sends an amount typed with a comma as a string with a point', async () => {
    mockSavedList();

    await createTransaction({ ...INPUT, values: { ...VALID_VALUES, amount: '12,5' } });

    expect(create).toHaveBeenCalledExactlyOnceWith({
      type: 'expense',
      amount: '12.50',
      currency: 'UAH',
      categoryId: 'category-id',
      date: '2025-02-03',
    });
  });

  it('maps an API NOT_FOUND error to an error ActionState', async () => {
    create.mockRejectedValue(
      new AppError({ code: ErrorCode.NotFound, message: 'Category not found' }),
    );

    const actual = await createTransaction(INPUT);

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

    const actual = await createTransaction(INPUT);

    expect(actual).toEqual({
      status: 'error',
      code: 'UNPROCESSABLE_ENTITY',
      message: 'Category type does not match',
    });
  });

  it('returns a validation error without calling the API when input is invalid', async () => {
    const actual = await createTransaction({
      ...INPUT,
      values: { ...VALID_VALUES, amount: '0' },
    });

    expect(actual).toEqual({ status: 'error', code: 'VALIDATION_ERROR' });
    expect(create).not.toHaveBeenCalled();
  });

  it('refuses a date that no list can show without calling the API', async () => {
    const actual = await createTransaction({
      ...INPUT,
      values: { ...VALID_VALUES, date: '2205-03-25' },
    });

    expect(actual).toEqual({ status: 'error', code: 'VALIDATION_ERROR' });
    expect(create).not.toHaveBeenCalled();
  });

  it('refreshes the list and opens the month of the transaction in the same view', async () => {
    mockSavedList();

    await createTransaction(INPUT);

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

    await createTransaction({ ...INPUT, listPeriod: { isAllMonths: true, period: '2024-11' } });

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

describe('a create that stays in the form', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('saves one transaction, refreshes the pages and opens no other', async () => {
    create.mockResolvedValue(CREATED_TRANSACTION);

    await createTransaction({ ...STAY_INPUT, values: { ...VALID_VALUES, amount: '12,5' } });

    expect(create).toHaveBeenCalledOnce();
    expect(create.mock.calls).toMatchObject([[{ amount: '12.50' }]]);
    expect(revalidatePath).toHaveBeenCalledExactlyOnceWith('/transactions');
    expect(redirect).not.toHaveBeenCalled();
    expect(findAll).not.toHaveBeenCalled();
  });

  it.each([
    {
      locale: 'en',
      categoryParentName: null,
      amountText: 'UAH\u00A012.50',
      categoryLabel: 'Taxi',
    },
    {
      locale: 'en',
      categoryParentName: 'Transport',
      amountText: 'UAH\u00A012.50',
      categoryLabel: 'Transport / Taxi',
    },
    {
      locale: 'uk',
      categoryParentName: 'Transport',
      amountText: '12,50\u00A0₴',
      categoryLabel: 'Transport / Taxi',
    },
  ])(
    'names the saved transaction as the list does ($locale, $categoryParentName)',
    async ({ locale, categoryParentName, amountText, categoryLabel }) => {
      create.mockResolvedValue({ ...CREATED_TRANSACTION, categoryParentName });

      expect(await createTransaction({ ...STAY_INPUT, locale })).toStrictEqual({
        status: 'saved',
        transaction: {
          id: 'transaction-1',
          type: 'expense',
          amountText,
          categoryLabel,
          date: '2025-02-03',
        },
      });
    },
  );

  it('refuses invalid input without calling the API', async () => {
    const actual = await createTransaction({
      ...STAY_INPUT,
      values: { ...VALID_VALUES, amount: '0' },
    });

    expect(actual).toEqual({ status: 'error', code: 'VALIDATION_ERROR' });
    expect(create).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('returns the error of the API without a refresh', async () => {
    create.mockRejectedValue(
      new AppError({ code: ErrorCode.NotFound, message: 'Category not found' }),
    );

    const actual = await createTransaction(STAY_INPUT);

    expect(actual).toEqual({
      status: 'error',
      code: 'NOT_FOUND',
      message: 'Category not found',
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
