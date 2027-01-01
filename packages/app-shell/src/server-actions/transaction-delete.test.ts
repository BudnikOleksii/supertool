import { describe, expect, it, vi } from 'vitest';

import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { deleteTransaction } from './transaction-delete';

const { createServerPorts } = vi.hoisted(() => ({
  createServerPorts: vi.fn<() => Promise<Pick<ServerPorts, 'backendApi'>>>(),
}));

vi.mock('server-only', () => ({}));

vi.mock('../composition/create-server-ports', () => ({ createServerPorts }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect: vi.fn() }));

describe('deleteTransaction', () => {
  it('deletes with the ports of the request', async () => {
    const remove = vi
      .fn()
      .mockRejectedValue(new AppError({ code: ErrorCode.NotFound, message: 'Not found' }));
    createServerPorts.mockResolvedValue(
      createFakeServerPorts({ backendApi: { transactions: { remove } } }),
    );

    expect(
      await deleteTransaction({
        id: 'transaction-1',
        period: '2025-02',
        isAllMonths: false,
        page: 1,
        locale: 'en',
        view: { sortBy: 'date', sortOrder: 'desc' },
      }),
    ).toMatchObject({ status: 'error', code: 'NOT_FOUND' });
    expect(remove).toHaveBeenCalledExactlyOnceWith('transaction-1');
  });
});
