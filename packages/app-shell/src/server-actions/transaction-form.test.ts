import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { BackendApi } from '@supertool/core/src/ports/backend-api';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { createTransaction, openSavedTransaction, updateTransaction } from './transaction-form';

const { createServerPorts, redirect } = vi.hoisted(() => ({
  redirect: vi.fn(),
  createServerPorts: vi.fn<() => Promise<Pick<ServerPorts, 'backendApi'>>>(),
}));

vi.mock('server-only', () => ({}));

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

vi.mock('../composition/create-server-ports', () => ({ createServerPorts }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect }));

const NOT_FOUND = new AppError({ code: ErrorCode.NotFound, message: 'Not found' });
const BODY = {
  type: 'expense',
  amount: '12.50',
  currency: 'UAH',
  categoryId: 'category-1',
  date: '2025-02-03',
} as const;
const INPUT = {
  values: BODY,
  view: { sortBy: 'date', sortOrder: 'desc' },
  listPeriod: { isAllMonths: false },
  locale: 'en',
} as const;

const create = vi.fn<BackendApi['transactions']['create']>();
const update = vi.fn<BackendApi['transactions']['update']>();
const findAll = vi.fn<BackendApi['transactions']['findAll']>();

describe('the actions of the transaction form', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('create and update with the ports of the request', async () => {
    create.mockRejectedValue(NOT_FOUND);
    update.mockRejectedValue(NOT_FOUND);
    createServerPorts.mockResolvedValue(
      createFakeServerPorts({ backendApi: { transactions: { create, update } } }),
    );

    expect(await createTransaction({ ...INPUT, afterSave: 'openList' })).toMatchObject({
      code: 'NOT_FOUND',
    });
    expect(await updateTransaction({ id: 'transaction-1', ...INPUT })).toMatchObject({
      code: 'NOT_FOUND',
    });
    expect(create).toHaveBeenCalledExactlyOnceWith(BODY);
    expect(update).toHaveBeenCalledExactlyOnceWith('transaction-1', BODY);
  });

  it('opens a saved transaction with the ports of the request', async () => {
    findAll.mockResolvedValue({ data: [], meta: { page: 1, limit: 100, total: 0 } });
    createServerPorts.mockResolvedValue(
      createFakeServerPorts({ backendApi: { transactions: { findAll } } }),
    );

    await openSavedTransaction({
      transaction: { id: 'transaction-1', date: BODY.date, type: BODY.type },
      view: INPUT.view,
      listPeriod: INPUT.listPeriod,
      locale: INPUT.locale,
    });

    expect(findAll).toHaveBeenCalledOnce();
    expect(redirect).toHaveBeenCalledExactlyOnceWith({
      href: { pathname: '/transactions', query: { period: '2025-02', ...INPUT.view } },
      locale: 'en',
    });
  });
});
