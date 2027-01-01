import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { DishesApi, RecipesApi, UsersApi } from '@supertool/core/src/ports/backend-api';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { buildDish } from '@supertool/port-fakes/src/build-dish';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';
import { UNKNOWN_RECIPE_CALORIES } from '@supertool/port-fakes/src/unknown-recipe-calories';

import { loadRecipeEditPage, loadRecipeNewPage } from './load-recipe-form-page';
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
const ID = 'recipe-1';
const DISH_CHOICE = { status: 'success', dishList: [buildDish()] };
const RECIPE = {
  id: ID,
  name: 'Borscht',
  ingredientList: [],
  stepList: [],
  ...UNKNOWN_RECIPE_CALORIES,
  createdAt: '2027-01-01T00:00:00.000Z',
  updatedAt: '2027-01-01T00:00:00.000Z',
};

const me = vi.fn<UsersApi['me']>();
const findOne = vi.fn<RecipesApi['findOne']>();
const findAll = vi.fn<DishesApi['findAll']>();

beforeEach(() => {
  getServerPorts.mockResolvedValue(
    createFakeServerPorts({
      backendApi: { users: { me }, recipes: { findOne }, dishes: { findAll } },
    }),
  );
  me.mockResolvedValue(NEW_USER_PROFILE);
  findAll.mockResolvedValue({ data: [buildDish()], meta: { page: 1, limit: 100, total: 1 } });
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

describe('the pages with the form of a recipe', () => {
  it('read the dishes for a new recipe', async () => {
    expect(await loadRecipeNewPage({ locale: LOCALE, searchParams: {} })).toEqual({
      dishId: null,
      dishChoice: DISH_CHOICE,
    });
  });

  it('take the dish of a new recipe from the address', async () => {
    const searchParams = { dishId: 'dish-1' };

    expect(await loadRecipeNewPage({ locale: LOCALE, searchParams })).toMatchObject({
      dishId: 'dish-1',
    });
  });

  it('read the recipe and the dishes for a change', async () => {
    findOne.mockResolvedValue(RECIPE);

    expect(await loadRecipeEditPage({ locale: LOCALE, id: ID })).toEqual({
      recipeResult: { status: 'success', recipe: RECIPE },
      dishChoice: DISH_CHOICE,
    });
    expect(findOne).toHaveBeenCalledExactlyOnceWith(ID);
  });

  it('keep the form and the recipe when the dishes cannot be read', async () => {
    findAll.mockRejectedValue(FAILED_REQUEST_ERROR);
    findOne.mockResolvedValue(RECIPE);

    expect(await loadRecipeNewPage({ locale: LOCALE, searchParams: {} })).toEqual({
      dishId: null,
      dishChoice: { status: 'error' },
    });
    expect(await loadRecipeEditPage({ locale: LOCALE, id: ID })).toEqual({
      recipeResult: { status: 'success', recipe: RECIPE },
      dishChoice: { status: 'error' },
    });
  });

  it('keep the page when the recipe cannot be read', async () => {
    findOne.mockRejectedValue(FAILED_REQUEST_ERROR);

    expect(await loadRecipeEditPage({ locale: LOCALE, id: ID })).toEqual({
      recipeResult: { status: 'error' },
      dishChoice: DISH_CHOICE,
    });
  });

  it('open the page “not found” for an unknown recipe', async () => {
    findOne.mockRejectedValue(new AppError({ code: ErrorCode.NotFound, message: 'None' }));

    await expect(loadRecipeEditPage({ locale: LOCALE, id: ID })).rejects.toBe(NOT_FOUND_SIGNAL);
  });

  it('open the sign-in without a session and read nothing', async () => {
    me.mockRejectedValue(SIGNED_OUT_ERROR);

    await expect(loadRecipeNewPage({ locale: LOCALE, searchParams: {} })).rejects.toBe(
      REDIRECT_SIGNAL,
    );
    await expect(loadRecipeEditPage({ locale: LOCALE, id: ID })).rejects.toBe(REDIRECT_SIGNAL);
    expect(findAll).not.toHaveBeenCalled();
    expect(findOne).not.toHaveBeenCalled();
  });
});
