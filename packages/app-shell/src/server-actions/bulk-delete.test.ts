import { describe, expect, it, vi } from 'vitest';

import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { bulkDeleteTransactions } from './bulk-delete';

const { createServerPorts } = vi.hoisted(() => ({
  createServerPorts: vi.fn<() => Promise<Pick<ServerPorts, 'backendApi'>>>(),
}));

vi.mock('server-only', () => ({}));

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

vi.mock('../composition/create-server-ports', () => ({ createServerPorts }));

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
