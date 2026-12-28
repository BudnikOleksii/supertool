import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { RecurringTransactionsApi } from '@supertool/core/src/ports/backend-api';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import { fetchRecurringTransaction } from './fetch-recurring-transaction';
import { buildRule } from './test-support/form-action-fixtures';

const { redirect } = vi.hoisted(() => ({ redirect: vi.fn() }));

vi.mock('server-only', () => ({}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect }));

const RULE = buildRule();

const findOne = vi.fn<RecurringTransactionsApi['findOne']>();
const API = createFakeBackendApi({ recurringTransactions: { findOne } }).recurringTransactions;

const readRule = () => fetchRecurringTransaction(API, RULE.id, 'en');

describe('fetchRecurringTransaction', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('returns the recurring transaction', async () => {
    findOne.mockResolvedValue(RULE);

    expect(await readRule()).toEqual({ status: 'success', recurringTransaction: RULE });
    expect(findOne).toHaveBeenCalledExactlyOnceWith(RULE.id);
  });

  it('tells a missing recurring transaction from a failed read', async () => {
    findOne.mockRejectedValue(new AppError({ code: ErrorCode.NotFound, message: 'Not found' }));
    expect(await readRule()).toEqual({ status: 'notFound' });

    findOne.mockRejectedValue(new AppError({ code: UNKNOWN_ERROR_CODE, message: 'Down' }));
    expect(await readRule()).toEqual({ status: 'error' });
    expect(redirect).not.toHaveBeenCalled();
  });

  it('sends a signed-out user to sign-in', async () => {
    findOne.mockRejectedValue(
      new AppError({ code: ErrorCode.Unauthorized, message: 'No session' }),
    );

    await readRule();

    expect(redirect).toHaveBeenCalledExactlyOnceWith({ href: '/sign-in', locale: 'en' });
  });
});
