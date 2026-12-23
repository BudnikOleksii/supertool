import { afterEach, describe, expect, it, vi } from 'vitest';

import type { CategoryResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { BackendApi } from '@supertool/core/src/ports/backend-api';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { createCategory } from './create-category';
import { deleteCategory } from './delete-category';
import { updateCategory } from './update-category';

const { revalidatePath } = vi.hoisted(() => ({ revalidatePath: vi.fn() }));

vi.mock('next/cache', () => ({ revalidatePath }));

vi.mock('@supertool/app-shell/src/composition/create-server-ports', () => ({
  createServerPorts: async () => PORTS,
}));

const CATEGORY = { id: 'category-1' } as unknown as CategoryResponseDto;
const create = vi.fn<BackendApi['categories']['create']>().mockResolvedValue(CATEGORY);
const update = vi.fn<BackendApi['categories']['update']>().mockResolvedValue(CATEGORY);
const remove = vi.fn<BackendApi['categories']['remove']>().mockResolvedValue(undefined);
const PORTS = createFakeServerPorts({ backendApi: { categories: { create, update, remove } } });

const VALUES = { name: 'Їжа', type: 'expense', parentId: '' } as const;
const CONFLICT = new AppError({ code: ErrorCode.Conflict, message: 'Already exists' });
const CONFLICT_STATE = { status: 'error', code: 'CONFLICT', message: 'Already exists' };

describe('category actions', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('creates a top-level category without a parent and revalidates the list', async () => {
    expect(await createCategory(VALUES)).toEqual({ status: 'success' });
    expect(create).toHaveBeenCalledExactlyOnceWith({ name: 'Їжа', type: 'expense' });
    expect(revalidatePath).toHaveBeenCalledExactlyOnceWith('/categories');
  });

  it('updates the name and clears an empty parent', async () => {
    expect(await updateCategory('category-1', VALUES)).toEqual({ status: 'success' });
    expect(update).toHaveBeenCalledExactlyOnceWith('category-1', { name: 'Їжа', parentId: null });
    expect(revalidatePath).toHaveBeenCalledExactlyOnceWith('/categories');
  });

  it('deletes a category, with a reassignment when there is one', async () => {
    const reassignment = { reassignTransactionsToCategoryId: 'category-2' };

    expect(await deleteCategory('category-1')).toEqual({ status: 'success' });
    await deleteCategory('category-1', reassignment);

    expect(remove.mock.calls).toEqual([
      ['category-1', {}],
      ['category-1', reassignment],
    ]);
  });

  it('rejects an empty name before it calls the API', async () => {
    const values = { ...VALUES, name: '' };

    expect(await createCategory(values)).toEqual({ status: 'error', code: 'VALIDATION_ERROR' });
    expect(await updateCategory('category-1', values)).toEqual({
      status: 'error',
      code: 'VALIDATION_ERROR',
    });
    expect(create).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it('returns the API error and does not revalidate', async () => {
    create.mockRejectedValueOnce(CONFLICT);
    update.mockRejectedValueOnce(CONFLICT);
    remove.mockRejectedValueOnce(CONFLICT);

    expect(await createCategory(VALUES)).toEqual(CONFLICT_STATE);
    expect(await updateCategory('category-1', VALUES)).toEqual(CONFLICT_STATE);
    expect(await deleteCategory('category-1')).toEqual(CONFLICT_STATE);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
