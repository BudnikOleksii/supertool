import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { RecipesApi } from '@supertool/core/src/ports/backend-api';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';
import { UNKNOWN_RECIPE_CALORIES } from '@supertool/port-fakes/src/unknown-recipe-calories';

import { EMPTY_INGREDIENT, EMPTY_YIELD } from '../model/empty-item';
import { createSaveRecipeAction } from './create-save-recipe-action';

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
  ingredientList: [EMPTY_INGREDIENT, { ...EMPTY_INGREDIENT, name: 'Сіль' }],
  stepList: [{ text: 'Посолити' }],
  yield: EMPTY_YIELD,
};
const BODY = {
  name: 'Борщ',
  ingredientList: [{ name: 'Сіль' }],
  stepList: ['Посолити'],
  yield: null,
};

const RECIPE = {
  id: 'recipe-1',
  name: 'Борщ',
  ingredientList: [],
  stepList: [],
  ...UNKNOWN_RECIPE_CALORIES,
  createdAt: TIMESTAMP,
  updatedAt: TIMESTAMP,
};

const create = vi.fn<RecipesApi['create']>();
const update = vi.fn<RecipesApi['update']>();
const saveRecipe = createSaveRecipeAction(
  createFakeServerPorts({ backendApi: { recipes: { create, update } } }),
);

const expectRecipeOpened = (): void => {
  expect(revalidatePath.mock.calls).toEqual([['/recipes'], ['/dishes'], ['/diary']]);
  expect(redirect).toHaveBeenCalledExactlyOnceWith({
    href: { pathname: '/recipes/recipe-1', query: { saved: 'true' } },
    locale: 'uk',
  });
};

afterEach(() => {
  vi.resetAllMocks();
});

describe('createSaveRecipeAction', () => {
  it('stores the recipe and opens it with the message about the save', async () => {
    create.mockResolvedValue(RECIPE);

    await saveRecipe({ id: null, dishId: null, values: VALUES, locale: 'uk' });

    expect(create).toHaveBeenCalledExactlyOnceWith(BODY);
    expectRecipeOpened();
  });

  it('changes a stored recipe and opens it the same way', async () => {
    update.mockResolvedValue(RECIPE);

    await saveRecipe({ id: 'recipe-1', dishId: null, values: VALUES, locale: 'uk' });

    expect(update).toHaveBeenCalledExactlyOnceWith('recipe-1', BODY);
    expect(create).not.toHaveBeenCalled();
    expectRecipeOpened();
  });

  it('refuses wrong values without a request', async () => {
    expect(
      await saveRecipe({ id: null, dishId: null, values: { ...VALUES, name: ' ' }, locale: 'en' }),
    ).toEqual({
      status: 'error',
      code: 'VALIDATION_ERROR',
    });
    expect(create).not.toHaveBeenCalled();
  });

  it('answers with the code of a refusal and opens nothing', async () => {
    create.mockRejectedValue(new AppError({ code: ErrorCode.Unauthorized, message: 'None' }));

    expect(
      await saveRecipe({ id: null, dishId: null, values: VALUES, locale: 'en' }),
    ).toMatchObject({
      status: 'error',
      code: 'UNAUTHORIZED',
    });
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it.each([
    [ErrorCode.NotFound, 'dishId was not found', 'dishGone'],
    [ErrorCode.ValidationError, 'dishId must not be the dish of a recipe', 'dishOfRecipe'],
    [ErrorCode.ValidationError, 'unit must fit the measure portion of the dish', 'measureChanged'],
  ])('names the ingredient of the form for %s %s', async (code, text, problem) => {
    const details = { messages: [`ingredientList.0.${text}`] };
    create.mockRejectedValue(new AppError({ code, message: 'Validation failed', details }));

    expect(
      await saveRecipe({ id: null, dishId: null, values: VALUES, locale: 'en' }),
    ).toMatchObject({
      status: 'error',
      ingredientProblemList: [{ index: 1, problem }],
    });
    expect(revalidatePath).toHaveBeenCalledExactlyOnceWith('/recipes');
  });

  it('names no ingredient when the recipe itself is gone', async () => {
    update.mockRejectedValue(new AppError({ code: ErrorCode.NotFound, message: 'None' }));

    expect(
      await saveRecipe({ id: 'recipe-1', dishId: null, values: VALUES, locale: 'en' }),
    ).toEqual({
      status: 'error',
      code: 'NOT_FOUND',
      message: 'None',
    });
  });

  it('stores a new recipe for a dish of the list', async () => {
    create.mockRejectedValue(new AppError({ code: ErrorCode.InternalError, message: 'None' }));
    await saveRecipe({ id: null, dishId: 'dish-1', values: VALUES, locale: 'en' });

    expect(create).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ dishId: 'dish-1' }));
  });

  it.each([
    [ErrorCode.NotFound, 'dishId was not found', 'dishMissing'],
    [ErrorCode.Conflict, 'dishId must not have a recipe', 'dishHasRecipe'],
    [ErrorCode.Conflict, 'dishId must not be an ingredient', 'dishIsIngredient'],
  ])('says why the dish cannot get a recipe: %s %s', async (code, text, dishProblem) => {
    create.mockRejectedValue(
      new AppError({ code, message: 'Refused', details: { messages: [text] } }),
    );

    expect(
      await saveRecipe({ id: null, dishId: 'dish-1', values: VALUES, locale: 'en' }),
    ).toMatchObject({ status: 'error', dishProblem });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
