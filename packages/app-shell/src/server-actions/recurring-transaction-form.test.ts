import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { BackendApi } from '@supertool/core/src/ports/backend-api';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import {
  createRecurringTransaction,
  updateRecurringTransaction,
} from './recurring-transaction-form';

const { createServerPorts } = vi.hoisted(() => ({
  createServerPorts: vi.fn<() => Promise<Pick<ServerPorts, 'backendApi'>>>(),
}));

vi.mock('server-only', () => ({}));

vi.mock('../composition/create-server-ports', () => ({ createServerPorts }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect: vi.fn() }));

const NOT_FOUND = new AppError({ code: ErrorCode.NotFound, message: 'Not found' });
const VALUES = {
  type: 'expense',
  amount: '12.50',
  currency: 'UAH',
  categoryId: 'category-1',
  startDate: '2025-02-03',
  interval: 'month',
} as const;
const BODY = { ...VALUES, step: 1 };
const INPUT = {
  values: { ...VALUES, note: '', step: '1', endDate: '' },
  locale: 'en',
} as const;

const create = vi.fn<BackendApi['recurringTransactions']['create']>();
const update = vi.fn<BackendApi['recurringTransactions']['update']>();

describe('the actions of the recurring transaction form', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('create and update with the ports of the request', async () => {
    create.mockRejectedValue(NOT_FOUND);
    update.mockRejectedValue(NOT_FOUND);
    createServerPorts.mockResolvedValue(
      createFakeServerPorts({ backendApi: { recurringTransactions: { create, update } } }),
    );

    expect(await createRecurringTransaction(INPUT)).toMatchObject({ code: 'NOT_FOUND' });
    expect(
      await updateRecurringTransaction({ id: 'rule-1', status: 'active', ...INPUT }),
    ).toMatchObject({
      code: 'NOT_FOUND',
    });
    expect(create).toHaveBeenCalledExactlyOnceWith(BODY);
    expect(update).toHaveBeenCalledExactlyOnceWith('rule-1', BODY);
  });
});
