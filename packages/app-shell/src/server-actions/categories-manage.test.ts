import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { BackendApi } from '@supertool/core/src/ports/backend-api';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { createCategory, deleteCategory, updateCategory } from './categories-manage';

const { createServerPorts } = vi.hoisted(() => ({
  createServerPorts: vi.fn<() => Promise<Pick<ServerPorts, 'backendApi'>>>(),
}));

vi.mock('server-only', () => ({}));

vi.mock('../composition/create-server-ports', () => ({ createServerPorts }));

const NOT_FOUND = new AppError({ code: ErrorCode.NotFound, message: 'Not found' });
const VALUES = { name: 'Food', type: 'expense', parentId: '' } as const;

const create = vi.fn<BackendApi['categories']['create']>();
const update = vi.fn<BackendApi['categories']['update']>();
const remove = vi.fn<BackendApi['categories']['remove']>();

describe('the actions of the categories', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('create, update and delete with the ports of the request', async () => {
    create.mockRejectedValue(NOT_FOUND);
    update.mockRejectedValue(NOT_FOUND);
    remove.mockRejectedValue(NOT_FOUND);
    createServerPorts.mockResolvedValue(
      createFakeServerPorts({ backendApi: { categories: { create, update, remove } } }),
    );

    expect(await createCategory(VALUES)).toMatchObject({ code: 'NOT_FOUND' });
    expect(await updateCategory({ id: 'category-1', values: VALUES })).toMatchObject({
      code: 'NOT_FOUND',
    });
    expect(await deleteCategory({ id: 'category-1', reassignment: {} })).toMatchObject({
      code: 'NOT_FOUND',
    });
    expect(create).toHaveBeenCalledExactlyOnceWith({ name: 'Food', type: 'expense' });
    expect(update).toHaveBeenCalledExactlyOnceWith('category-1', { name: 'Food', parentId: null });
    expect(remove).toHaveBeenCalledExactlyOnceWith('category-1', {});
  });
});
