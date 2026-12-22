import { describe, expect, it, vi } from 'vitest';

import type { BackendApi } from '@supertool/core/src/ports/backend-api';

import { createFakeServerPorts } from './create-fake-server-ports';

describe('createFakeServerPorts', () => {
  it('rejects a call of the backend that the test did not answer, and names the method', async () => {
    const { backendApi } = createFakeServerPorts();

    await expect(backendApi.users.me()).rejects.toThrow('"users.me"');
  });

  it('replaces one method of a tag and keeps the others', async () => {
    const remove = vi.fn<BackendApi['categories']['remove']>().mockResolvedValue(undefined);
    const { backendApi } = createFakeServerPorts({ backendApi: { categories: { remove } } });

    await backendApi.categories.remove('id', {});

    expect(remove).toHaveBeenCalledExactlyOnceWith('id', {});
    await expect(backendApi.categories.findAll()).rejects.toThrow('"categories.findAll"');
  });

  it('replaces a whole port', () => {
    const errorReporter = { report: vi.fn() };

    expect(createFakeServerPorts({ errorReporter }).errorReporter).toBe(errorReporter);
  });
});
