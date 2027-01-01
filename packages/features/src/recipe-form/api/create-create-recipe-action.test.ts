import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { RecipesApi } from '@supertool/core/src/ports/backend-api';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { createCreateRecipeAction } from './create-create-recipe-action';

const { revalidatePath, redirect } = vi.hoisted(() => ({
  revalidatePath: vi.fn(),
  redirect: vi.fn(),
}));

vi.mock('server-only', () => ({}));

vi.mock('next/cache', () => ({ revalidatePath }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect }));

const TIMESTAMP = '2027-01-01T00:00:00.000Z';
const VALUES = {
  name: 'Борщ',
  ingredientList: [{ name: 'Сіль', quantity: '', unit: 'grams' as const }],
  stepList: [{ text: 'Посолити' }],
};
const BODY = { name: 'Борщ', ingredientList: [{ name: 'Сіль' }], stepList: ['Посолити'] };

const create = vi.fn<RecipesApi['create']>();
const createRecipe = createCreateRecipeAction(
  createFakeServerPorts({ backendApi: { recipes: { create } } }),
);

afterEach(() => {
  vi.resetAllMocks();
});

describe('createCreateRecipeAction', () => {
  it('stores the recipe and opens it with the message about the save', async () => {
    create.mockResolvedValue({
      id: 'recipe-1',
      name: 'Борщ',
      ingredientList: [],
      stepList: [],
      createdAt: TIMESTAMP,
      updatedAt: TIMESTAMP,
    });

    await createRecipe({ values: VALUES, locale: 'uk' });

    expect(create).toHaveBeenCalledExactlyOnceWith(BODY);
    expect(revalidatePath).toHaveBeenCalledExactlyOnceWith('/recipes');
    expect(redirect).toHaveBeenCalledExactlyOnceWith({
      href: { pathname: '/recipes/recipe-1', query: { saved: 'true' } },
      locale: 'uk',
    });
  });

  it('refuses wrong values without a request', async () => {
    expect(await createRecipe({ values: { ...VALUES, name: ' ' }, locale: 'en' })).toEqual({
      status: 'error',
      code: 'VALIDATION_ERROR',
    });
    expect(create).not.toHaveBeenCalled();
  });

  it('answers with the code of a refusal and opens nothing', async () => {
    create.mockRejectedValue(new AppError({ code: ErrorCode.Unauthorized, message: 'None' }));

    expect(await createRecipe({ values: VALUES, locale: 'en' })).toMatchObject({
      status: 'error',
      code: 'UNAUTHORIZED',
    });
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });
});
