import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { RecipesApi } from '@supertool/core/src/ports/backend-api';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { createDeleteRecipeAction } from './create-delete-recipe-action';

const { revalidatePath, redirect } = vi.hoisted(() => ({
  revalidatePath: vi.fn(),
  redirect: vi.fn(),
}));

vi.mock('server-only', () => ({}));

vi.mock('next/cache', () => ({ revalidatePath }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect }));

const INPUT = { id: 'recipe-1', locale: 'uk' };

const remove = vi.fn<RecipesApi['remove']>();
const deleteRecipe = createDeleteRecipeAction(
  createFakeServerPorts({ backendApi: { recipes: { remove } } }),
);

const expectListOpened = (): void => {
  expect(revalidatePath.mock.calls).toEqual([['/recipes'], ['/dishes']]);
  expect(redirect).toHaveBeenCalledExactlyOnceWith({
    href: { pathname: '/recipes', query: { deleted: 'true' } },
    locale: 'uk',
  });
};

afterEach(() => {
  vi.resetAllMocks();
});

describe('createDeleteRecipeAction', () => {
  it('deletes the recipe and opens the list', async () => {
    remove.mockResolvedValue();

    await deleteRecipe(INPUT);

    expect(remove).toHaveBeenCalledExactlyOnceWith('recipe-1');
    expectListOpened();
  });

  it('opens the list when another tab has deleted the recipe', async () => {
    remove.mockRejectedValue(new AppError({ code: ErrorCode.NotFound, message: 'No' }));

    await deleteRecipe(INPUT);

    expectListOpened();
  });

  it('answers with the code of another failure and opens nothing', async () => {
    remove.mockRejectedValue(new AppError({ code: UNKNOWN_ERROR_CODE, message: 'Down' }));

    expect(await deleteRecipe(INPUT)).toMatchObject({ status: 'error', code: 'UNKNOWN' });
    expect(redirect).not.toHaveBeenCalled();
  });
});
