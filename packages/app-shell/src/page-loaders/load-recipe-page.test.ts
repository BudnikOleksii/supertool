import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { RecipesApi, UsersApi } from '@supertool/core/src/ports/backend-api';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';
import { UNKNOWN_RECIPE_CALORIES } from '@supertool/port-fakes/src/unknown-recipe-calories';

import { loadRecipePage } from './load-recipe-page';
import {
  FAILED_REQUEST_ERROR,
  LOCALE,
  NEW_USER_PROFILE,
  REDIRECT_SIGNAL,
  SIGNED_OUT_ERROR,
} from './test-support/page-loader-fixtures';

const { getServerPorts, redirect, notFound } = vi.hoisted(() => ({
  getServerPorts: vi.fn<() => Promise<ServerPorts>>(),
  redirect: vi.fn(),
  notFound: vi.fn(),
}));

vi.mock('server-only', () => ({}));

vi.mock('next/navigation', () => ({ notFound }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect }));

vi.mock('../composition/get-server-ports', () => ({ getServerPorts }));

const NOT_FOUND_SIGNAL = new Error('not found');
const RECIPE = {
  id: 'recipe-1',
  name: 'Borscht',
  ingredientList: [],
  stepList: ['Boil'],
  ...UNKNOWN_RECIPE_CALORIES,
  createdAt: '2027-01-01T00:00:00.000Z',
  updatedAt: '2027-01-01T00:00:00.000Z',
};

const me = vi.fn<UsersApi['me']>();
const findOne = vi.fn<RecipesApi['findOne']>();

const loadPage = async (searchParams = {}) =>
  loadRecipePage({ locale: LOCALE, id: 'recipe-1', searchParams });

beforeEach(() => {
  me.mockResolvedValue(NEW_USER_PROFILE);
  findOne.mockResolvedValue(RECIPE);
  getServerPorts.mockResolvedValue(
    createFakeServerPorts({ backendApi: { users: { me }, recipes: { findOne } } }),
  );
  redirect.mockImplementation(() => {
    throw REDIRECT_SIGNAL;
  });
  notFound.mockImplementation(() => {
    throw NOT_FOUND_SIGNAL;
  });
});

afterEach(() => {
  vi.resetAllMocks();
});

describe('loadRecipePage', () => {
  it('reads the recipe, and from the address whether it was saved just now', async () => {
    const recipeResult = { status: 'success', recipe: RECIPE };

    expect(await loadPage()).toEqual({ recipeResult, isSaved: false });
    expect(await loadPage({ saved: 'true' })).toEqual({ recipeResult, isSaved: true });
    expect(findOne).toHaveBeenLastCalledWith('recipe-1');
  });

  it('shows the page "not found" for a recipe that the API does not find', async () => {
    findOne.mockRejectedValue(new AppError({ code: ErrorCode.NotFound, message: 'No' }));

    await expect(loadPage()).rejects.toBe(NOT_FOUND_SIGNAL);
  });

  it('keeps the page when the recipe cannot be read', async () => {
    findOne.mockRejectedValue(FAILED_REQUEST_ERROR);

    expect(await loadPage()).toEqual({ recipeResult: { status: 'error' }, isSaved: false });
  });

  it('opens the sign-in without a session', async () => {
    me.mockRejectedValue(SIGNED_OUT_ERROR);

    await expect(loadPage()).rejects.toBe(REDIRECT_SIGNAL);
    expect(findOne).not.toHaveBeenCalled();
  });
});
