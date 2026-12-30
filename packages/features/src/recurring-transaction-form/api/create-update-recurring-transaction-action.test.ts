import { afterEach, describe, expect, it, vi } from 'vitest';

import type { AppErrorParams } from '@supertool/core/src/app-error/app-error';
import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { RecurringTransactionsApi } from '@supertool/core/src/ports/backend-api';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import type { UpdateRecurringTransactionInput } from './create-update-recurring-transaction-action';

import { createUpdateRecurringTransactionAction } from './create-update-recurring-transaction-action';
import { buildRule, REQUEST_BODY, VALUES } from './test-support/form-action-fixtures';

const { redirect } = vi.hoisted(() => ({ redirect: vi.fn() }));

vi.mock('server-only', () => ({}));

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect }));

const update = vi.fn<RecurringTransactionsApi['update']>();
const findAll = vi.fn<RecurringTransactionsApi['findAll']>();
const updateRecurringTransaction = createUpdateRecurringTransactionAction(
  createFakeServerPorts({ backendApi: { recurringTransactions: { update, findAll } } }),
);

const INPUT: UpdateRecurringTransactionInput = {
  id: 'rule-1',
  values: VALUES,
  status: 'active',
  locale: 'en',
};

const refuseWith = (params: Pick<AppErrorParams, 'code' | 'details'>): void => {
  update.mockRejectedValue(new AppError({ message: 'Refused', ...params }));
};

afterEach(() => {
  vi.resetAllMocks();
});

describe('createUpdateRecurringTransactionAction', () => {
  it.each([
    { amount: '0' },
    { categoryId: '' },
    { step: '100' },
    { startDate: '1999-12-31' },
    { endDate: '2025-02-02' },
    { endDate: 'incomplete' },
  ])('refuses %j without a request', async (override) => {
    expect(
      await updateRecurringTransaction({ ...INPUT, values: { ...VALUES, ...override } }),
    ).toEqual({ status: 'error', code: 'VALIDATION_ERROR' });
    expect(update).not.toHaveBeenCalled();
  });

  it.each(['NO_DATE_LEFT', 'CATEGORY_TYPE_MISMATCH'])('names the reason %s', async (reason) => {
    refuseWith({ code: ErrorCode.UnprocessableEntity, details: { reason } });

    expect(await updateRecurringTransaction(INPUT)).toEqual({ status: 'error', code: reason });
    expect(redirect).not.toHaveBeenCalled();
  });

  it.each([undefined, { reason: 'OTHER' }, 'NO_DATE_LEFT'])(
    'keeps the code of a refusal with the details %j',
    async (details) => {
      refuseWith({ code: ErrorCode.UnprocessableEntity, details });

      expect(await updateRecurringTransaction(INPUT)).toMatchObject({
        status: 'error',
        code: 'UNPROCESSABLE_ENTITY',
      });
    },
  );

  it.each([ErrorCode.NotFound, ErrorCode.Unauthorized])('keeps the code %s', async (code) => {
    refuseWith({ code });

    expect(await updateRecurringTransaction(INPUT)).toMatchObject({ status: 'error', code });
    expect(redirect).not.toHaveBeenCalled();
  });

  it('sends an amount typed with a comma as a string with a point', async () => {
    update.mockResolvedValue(buildRule({ status: 'finished', nextDate: null }));

    await updateRecurringTransaction({ ...INPUT, values: { ...VALUES, amount: '12,5' } });

    expect(update).toHaveBeenCalledExactlyOnceWith('rule-1', { ...REQUEST_BODY, amount: '12.50' });
  });

  it('changes the rule and opens the list with the same status', async () => {
    const savedRule = buildRule();
    update.mockResolvedValue(savedRule);
    findAll.mockResolvedValue({ data: [savedRule], meta: { page: 1, limit: 50, total: 1 } });

    await updateRecurringTransaction(INPUT);

    expect(update).toHaveBeenCalledExactlyOnceWith('rule-1', REQUEST_BODY);
    expect(findAll).toHaveBeenCalledExactlyOnceWith({ page: 1, limit: 50, status: 'active' });
    expect(redirect).toHaveBeenCalledExactlyOnceWith({
      href: { pathname: '/transactions/recurring', query: { status: 'active' } },
      locale: 'en',
    });
  });

  it('takes the status of the rule from the answer of the save', async () => {
    update.mockResolvedValue(buildRule({ status: 'finished', nextDate: null }));

    await updateRecurringTransaction(INPUT);

    expect(findAll).not.toHaveBeenCalled();
    expect(redirect).toHaveBeenCalledExactlyOnceWith({
      href: { pathname: '/transactions/recurring', query: { status: 'active' } },
      locale: 'en',
    });
  });
});
