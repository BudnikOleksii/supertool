import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { RecipesApi } from '@supertool/core/src/ports/backend-api';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';
import { UNKNOWN_RECIPE_CALORIES } from '@supertool/port-fakes/src/unknown-recipe-calories';

import type { FetchRecipeResult } from './fetch-recipe';

import { fetchRecipe } from './fetch-recipe';

const { redirect } = vi.hoisted(() => ({ redirect: vi.fn() }));

vi.mock('server-only', () => ({}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect }));

const RECIPE = {
  id: 'recipe-1',
  name: 'Borscht',
  ingredientList: [],
  stepList: ['Boil'],
  ...UNKNOWN_RECIPE_CALORIES,
  createdAt: '2027-01-01T00:00:00.000Z',
  updatedAt: '2027-01-01T00:00:00.000Z',
};

const findOne = vi.fn<RecipesApi['findOne']>();
const { recipes: API } = createFakeBackendApi({ recipes: { findOne } });

const readRecipe = async (): Promise<FetchRecipeResult> => fetchRecipe(API, 'recipe-1', 'en');

afterEach(() => {
  vi.resetAllMocks();
});

describe('fetchRecipe', () => {
  it('reads one recipe', async () => {
    findOne.mockResolvedValue(RECIPE);

    expect(await readRecipe()).toEqual({ status: 'success', recipe: RECIPE });
    expect(findOne).toHaveBeenCalledExactlyOnceWith('recipe-1');
  });

  it.each([
    [ErrorCode.NotFound, 'notFound'] as const,
    [ErrorCode.ValidationError, 'notFound'] as const,
    [UNKNOWN_ERROR_CODE, 'error'] as const,
  ])('answers the code %s with %s', async (code, status) => {
    findOne.mockRejectedValue(new AppError({ code, message: 'No' }));

    expect(await readRecipe()).toEqual({ status });
  });

  it('sends a visitor without a session to the sign-in', async () => {
    findOne.mockRejectedValue(new AppError({ code: ErrorCode.Unauthorized, message: 'None' }));

    await readRecipe();

    expect(redirect).toHaveBeenCalledExactlyOnceWith({ href: '/sign-in', locale: 'en' });
  });
});
