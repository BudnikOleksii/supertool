import { describe, expect, it, vi } from 'vitest';

import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { exportTransactions } from './transactions-export';

const { createServerPorts } = vi.hoisted(() => ({
  createServerPorts: vi.fn<() => Promise<Pick<ServerPorts, 'backendApi'>>>(),
}));

vi.mock('server-only', () => ({}));

vi.mock('../composition/create-server-ports', () => ({ createServerPorts }));

describe('exportTransactions', () => {
  it('exports with the ports of the request', async () => {
    const exportFile = vi.fn().mockResolvedValue({
      content: new Blob(['[]']),
      fileName: 'transactions.json',
      isTruncated: false,
    });
    createServerPorts.mockResolvedValue(
      createFakeServerPorts({ backendApi: { transactions: { export: exportFile } } }),
    );

    expect(await exportTransactions({ format: 'json' })).toMatchObject({
      status: 'success',
      content: '[]',
    });
    expect(exportFile).toHaveBeenCalledExactlyOnceWith({ format: 'json' });
  });
});
