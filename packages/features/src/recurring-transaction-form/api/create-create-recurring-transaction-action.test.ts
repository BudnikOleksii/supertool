import { afterEach, describe, expect, it, vi } from 'vitest';

import type { AppErrorParams } from '@supertool/core/src/app-error/app-error';
import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { RecurringTransactionsApi } from '@supertool/core/src/ports/backend-api';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import type { CreateRecurringTransactionInput } from './create-create-recurring-transaction-action';

import { createCreateRecurringTransactionAction } from './create-create-recurring-transaction-action';
import { buildRule, REQUEST_BODY, VALUES } from './test-support/form-action-fixtures';

const { redirect } = vi.hoisted(() => ({ redirect: vi.fn() }));

vi.mock('server-only', () => ({}));

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect }));

const create = vi.fn<RecurringTransactionsApi['create']>();
const findAll = vi.fn<RecurringTransactionsApi['findAll']>();
const createRecurringTransaction = createCreateRecurringTransactionAction(
  createFakeServerPorts({ backendApi: { recurringTransactions: { create, findAll } } }),
);

const INPUT: CreateRecurringTransactionInput = { values: VALUES, locale: 'en' };

const refuseWith = (params: Pick<AppErrorParams, 'code' | 'details'>): void => {
  create.mockRejectedValue(new AppError({ message: 'Refused', ...params }));
};

afterEach(() => {
  vi.resetAllMocks();
});

describe('createCreateRecurringTransactionAction', () => {
  it.each([
    { amount: '0' },
    { categoryId: '' },
    { step: '100' },
    { startDate: '1999-12-31' },
    { endDate: '2025-02-02' },
    { endDate: 'incomplete' },
  ])('refuses %j without a request', async (override) => {
    expect(
      await createRecurringTransaction({ ...INPUT, values: { ...VALUES, ...override } }),
    ).toEqual({ status: 'error', code: 'VALIDATION_ERROR' });
    expect(create).not.toHaveBeenCalled();
  });

  it.each(['NO_DATE_LEFT', 'CATEGORY_TYPE_MISMATCH'])('names the reason %s', async (reason) => {
    refuseWith({ code: ErrorCode.UnprocessableEntity, details: { reason } });

    expect(await createRecurringTransaction(INPUT)).toEqual({ status: 'error', code: reason });
    expect(redirect).not.toHaveBeenCalled();
  });

  it.each([undefined, { reason: 'OTHER' }, 'NO_DATE_LEFT'])(
    'keeps the code of a refusal with the details %j',
    async (details) => {
      refuseWith({ code: ErrorCode.UnprocessableEntity, details });

      expect(await createRecurringTransaction(INPUT)).toMatchObject({
        status: 'error',
        code: 'UNPROCESSABLE_ENTITY',
      });
    },
  );

  it.each([ErrorCode.NotFound, ErrorCode.Unauthorized])('keeps the code %s', async (code) => {
    refuseWith({ code });

    expect(await createRecurringTransaction(INPUT)).toMatchObject({ status: 'error', code });
    expect(redirect).not.toHaveBeenCalled();
  });

  it('sends an amount typed with a comma as a string with a point', async () => {
    const savedRule = buildRule();
    create.mockResolvedValue(savedRule);
    findAll.mockResolvedValue({ data: [savedRule], meta: { page: 1, limit: 50, total: 1 } });

    await createRecurringTransaction({ ...INPUT, values: { ...VALUES, amount: '12,5' } });

    expect(create).toHaveBeenCalledExactlyOnceWith({ ...REQUEST_BODY, amount: '12.50' });
  });

  it('sends the amount as a string and opens the list without a status', async () => {
    const savedRule = buildRule();
    create.mockResolvedValue(savedRule);
    findAll.mockResolvedValue({ data: [savedRule], meta: { page: 1, limit: 50, total: 1 } });

    await createRecurringTransaction(INPUT);

    expect(create).toHaveBeenCalledExactlyOnceWith(REQUEST_BODY);
    expect(findAll).toHaveBeenCalledExactlyOnceWith({ page: 1, limit: 50 });
    expect(redirect).toHaveBeenCalledExactlyOnceWith({
      href: { pathname: '/transactions/recurring', query: {} },
      locale: 'en',
    });
  });
});
