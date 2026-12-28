import { afterEach, describe, expect, it, vi } from 'vitest';

import type { RecurringTransactionListResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { RecurringTransactionsApi } from '@supertool/core/src/ports/backend-api';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import { fetchRecurringTransactions } from './fetch-recurring-transactions';

const { redirect } = vi.hoisted(() => ({ redirect: vi.fn() }));

vi.mock('server-only', () => ({}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect }));

const LOCALE = 'uk';
const PLACE = { page: 1, limit: 50 };
const RULE_PAGE: RecurringTransactionListResponseDto = {
  data: [],
  meta: { page: 1, limit: 50, total: 0 },
};

const findAll = vi.fn<RecurringTransactionsApi['findAll']>();
const API = createFakeBackendApi({ recurringTransactions: { findAll } }).recurringTransactions;

describe('fetchRecurringTransactions', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('returns the page of recurring transactions with the status', async () => {
    findAll.mockResolvedValue(RULE_PAGE);

    expect(await fetchRecurringTransactions(API, { ...PLACE, status: 'paused' }, LOCALE)).toEqual({
      status: 'success',
      recurringTransactions: RULE_PAGE,
    });
    expect(findAll.mock.calls).toStrictEqual([[{ ...PLACE, status: 'paused' }]]);
  });

  it('leaves out a status that is not chosen', async () => {
    findAll.mockResolvedValue(RULE_PAGE);

    await fetchRecurringTransactions(API, { ...PLACE, status: undefined }, LOCALE);

    expect(findAll.mock.calls).toStrictEqual([[PLACE]]);
  });

  it('reports a failed read instead of an empty page', async () => {
    findAll.mockRejectedValue(
      new AppError({ code: UNKNOWN_ERROR_CODE, message: 'The API request failed' }),
    );

    expect(await fetchRecurringTransactions(API, PLACE, LOCALE)).toEqual({ status: 'error' });
    expect(redirect).not.toHaveBeenCalled();
  });

  it('sends a signed-out user to sign-in', async () => {
    findAll.mockRejectedValue(
      new AppError({ code: ErrorCode.Unauthorized, message: 'No session' }),
    );

    await fetchRecurringTransactions(API, PLACE, LOCALE);

    expect(redirect).toHaveBeenCalledExactlyOnceWith({ href: '/sign-in', locale: LOCALE });
  });
});
