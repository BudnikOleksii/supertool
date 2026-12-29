import { describe, expect, it, vi } from 'vitest';

import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { bulkDeleteRecurringTransactions, bulkDeleteTransactions } from './bulk-delete';

const { createServerPorts } = vi.hoisted(() => ({
  createServerPorts: vi.fn<() => Promise<Pick<ServerPorts, 'backendApi'>>>(),
}));

vi.mock('server-only', () => ({}));

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

vi.mock('../composition/create-server-ports', () => ({ createServerPorts }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect: vi.fn() }));

const REMAINING_RULE_COUNT = 50;

describe('bulkDeleteTransactions', () => {
  it('deletes with the ports of the request', async () => {
    const bulkDelete = vi.fn().mockResolvedValue({ deletedCount: 1, failedList: [] });
    createServerPorts.mockResolvedValue(
      createFakeServerPorts({ backendApi: { transactions: { bulkDelete } } }),
    );

    expect(
      await bulkDeleteTransactions({ idList: ['transaction-1'], view: { kind: 'byDate' } }),
    ).toEqual({ status: 'success', deletedCount: 1, failedList: [] });
    expect(bulkDelete).toHaveBeenCalledExactlyOnceWith({ idList: ['transaction-1'] });
  });
});

describe('bulkDeleteRecurringTransactions', () => {
  it('deletes and reads the list with the ports of the request', async () => {
    const bulkDelete = vi.fn().mockResolvedValue({ deletedCount: 1, failedList: [] });
    const findAll = vi
      .fn()
      .mockResolvedValue({ data: [], meta: { page: 1, limit: 1, total: REMAINING_RULE_COUNT } });
    createServerPorts.mockResolvedValue(
      createFakeServerPorts({ backendApi: { recurringTransactions: { bulkDelete, findAll } } }),
    );

    expect(
      await bulkDeleteRecurringTransactions({
        idList: ['rule-1'],
        view: { status: 'active', page: 2, locale: 'en' },
      }),
    ).toEqual({ status: 'success', deletedCount: 1, failedList: [], page: 1 });
    expect(bulkDelete).toHaveBeenCalledExactlyOnceWith({ idList: ['rule-1'] });
    expect(findAll).toHaveBeenCalledExactlyOnceWith({ page: 1, limit: 1, status: 'active' });
  });
});
