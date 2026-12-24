import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { BackendApi } from '@supertool/core/src/ports/backend-api';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { createAssignDefaultCategoriesAction } from './create-assign-default-categories-action';

const { revalidatePath } = vi.hoisted(() => ({
  revalidatePath: vi.fn(),
}));

vi.mock('server-only', () => ({}));

vi.mock('next/cache', () => ({ revalidatePath }));

const createDefaults = vi.fn<BackendApi['categories']['createDefaults']>();
const assignDefaultCategories = createAssignDefaultCategoriesAction(
  createFakeServerPorts({ backendApi: { categories: { createDefaults } } }),
);

describe('createAssignDefaultCategoriesAction', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('returns the created counts and revalidates categories on success', async () => {
    const result = { topLevelCreated: 18, childrenCreated: 39 };
    createDefaults.mockResolvedValue(result);

    const actual = await assignDefaultCategories();

    expect(actual).toEqual({ status: 'success', result });
    expect(revalidatePath).toHaveBeenCalledWith('/categories');
  });

  it('passes an API error through as an error state', async () => {
    createDefaults.mockRejectedValue(
      new AppError({ code: ErrorCode.Unauthorized, message: 'Session expired' }),
    );

    const actual = await assignDefaultCategories();

    expect(actual).toEqual({
      status: 'error',
      code: 'UNAUTHORIZED',
      message: 'Session expired',
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
