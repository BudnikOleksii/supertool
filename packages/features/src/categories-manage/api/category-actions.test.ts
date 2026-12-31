import { afterEach, describe, expect, it, vi } from 'vitest';

import type { CategoryResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { BackendApi } from '@supertool/core/src/ports/backend-api';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { createCreateCategoryAction } from './create-create-category-action';
import { createDeleteCategoryAction } from './create-delete-category-action';
import { createUpdateCategoryAction } from './create-update-category-action';

const { revalidatePath } = vi.hoisted(() => ({ revalidatePath: vi.fn() }));

vi.mock('next/cache', () => ({ revalidatePath }));

vi.mock('server-only', () => ({}));

const CATEGORY = { id: 'category-1' } as unknown as CategoryResponseDto;
const create = vi.fn<BackendApi['categories']['create']>().mockResolvedValue(CATEGORY);
const update = vi.fn<BackendApi['categories']['update']>().mockResolvedValue(CATEGORY);
const remove = vi.fn<BackendApi['categories']['remove']>().mockResolvedValue(undefined);
const PORTS = createFakeServerPorts({ backendApi: { categories: { create, update, remove } } });

const createCategory = createCreateCategoryAction(PORTS);
const updateCategory = createUpdateCategoryAction(PORTS);
const deleteCategory = createDeleteCategoryAction(PORTS);

const VALUES = { name: 'Їжа', type: 'expense', parentId: '' } as const;
const CONFLICT = new AppError({ code: ErrorCode.Conflict, message: 'Already exists' });
const CONFLICT_STATE = { status: 'error', code: 'CONFLICT', message: 'Already exists' };

const buildRefusal = (details?: { reason: string }): AppError =>
  new AppError({ code: ErrorCode.UnprocessableEntity, message: 'Refused', details });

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
    expect(await updateCategory({ id: 'category-1', values: VALUES })).toEqual({
      status: 'success',
    });
    expect(update).toHaveBeenCalledExactlyOnceWith('category-1', { name: 'Їжа', parentId: null });
    expect(revalidatePath).toHaveBeenCalledExactlyOnceWith('/categories');
  });

  it('deletes a category, with a reassignment when there is one', async () => {
    const reassignment = { reassignTransactionsToCategoryId: 'category-2' };

    expect(await deleteCategory({ id: 'category-1', reassignment: {} })).toEqual({
      status: 'success',
    });
    await deleteCategory({ id: 'category-1', reassignment });

    expect(remove.mock.calls).toEqual([
      ['category-1', {}],
      ['category-1', reassignment],
    ]);
  });

  it('rejects an empty name before it calls the API', async () => {
    const values = { ...VALUES, name: '' };

    expect(await createCategory(values)).toEqual({ status: 'error', code: 'VALIDATION_ERROR' });
    expect(await updateCategory({ id: 'category-1', values })).toEqual({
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
    expect(await updateCategory({ id: 'category-1', values: VALUES })).toEqual(CONFLICT_STATE);
    expect(await deleteCategory({ id: 'category-1', reassignment: {} })).toEqual(CONFLICT_STATE);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('returns a delete that needs a target and revalidates the list, which may be out of date', async () => {
    remove.mockRejectedValueOnce(buildRefusal());

    expect(await deleteCategory({ id: 'category-1', reassignment: {} })).toEqual({
      status: 'error',
      code: 'UNPROCESSABLE_ENTITY',
      message: 'Refused',
    });
    expect(revalidatePath).toHaveBeenCalledExactlyOnceWith('/categories');
  });

  it('returns the reason of a taken name as the code and revalidates the list', async () => {
    remove.mockRejectedValueOnce(buildRefusal({ reason: 'SUBCATEGORY_NAME_TAKEN' }));

    expect(await deleteCategory({ id: 'category-1', reassignment: {} })).toEqual({
      status: 'error',
      code: 'SUBCATEGORY_NAME_TAKEN',
    });
    expect(revalidatePath).toHaveBeenCalledExactlyOnceWith('/categories');
  });

  it('returns the code of a refused delete whose reason it does not know', async () => {
    remove.mockRejectedValueOnce(buildRefusal({ reason: 'SOMETHING_NEW' }));

    expect(await deleteCategory({ id: 'category-1', reassignment: {} })).toMatchObject({
      status: 'error',
      code: 'UNPROCESSABLE_ENTITY',
    });
  });
});
