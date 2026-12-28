import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { RecurringTransactionsApi } from '@supertool/core/src/ports/backend-api';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import {
  deleteRecurringTransaction,
  pauseRecurringTransaction,
  resumeRecurringTransaction,
} from './recurring-transaction-manage';

const { createServerPorts } = vi.hoisted(() => ({
  createServerPorts: vi.fn<() => Promise<Pick<ServerPorts, 'backendApi'>>>(),
}));

vi.mock('server-only', () => ({}));

vi.mock('../composition/create-server-ports', () => ({ createServerPorts }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect: vi.fn() }));

const INPUT = { id: 'rule-1', page: 1, locale: 'en' };

const pause = vi.fn<RecurringTransactionsApi['pause']>();
const resume = vi.fn<RecurringTransactionsApi['resume']>();
const remove = vi.fn<RecurringTransactionsApi['remove']>();

describe('the actions of a row of the recurring transactions', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it.each([
    ['pause', pauseRecurringTransaction, pause],
    ['resume', resumeRecurringTransaction, resume],
    ['delete', deleteRecurringTransaction, remove],
  ])('%s with the ports of the request', async (_name, runAction, request) => {
    request.mockRejectedValue(new AppError({ code: ErrorCode.NotFound, message: 'Not found' }));
    createServerPorts.mockResolvedValue(
      createFakeServerPorts({
        backendApi: { recurringTransactions: { pause, resume, remove } },
      }),
    );

    expect(await runAction(INPUT)).toMatchObject({ status: 'error', code: 'NOT_FOUND' });
    expect(request).toHaveBeenCalledExactlyOnceWith('rule-1');
  });
});
