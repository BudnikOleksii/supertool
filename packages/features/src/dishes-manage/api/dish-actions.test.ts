import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { DishResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { DishesApi } from '@supertool/core/src/ports/backend-api';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import type { CreateDishInput } from './create-create-dish-action';

import { createCreateDishAction } from './create-create-dish-action';
import { createDeleteDishAction } from './create-delete-dish-action';
import { createUpdateDishAction } from './create-update-dish-action';

const { revalidatePath, redirect } = vi.hoisted(() => ({
  revalidatePath: vi.fn(),
  redirect: vi.fn(),
}));

vi.mock('next/cache', () => ({ revalidatePath }));

vi.mock('server-only', () => ({}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect }));

const PAGE_SIZE = 50;
const FIRST_PAGE = 1;
const DISHES_OF_TWO_PAGES = 60;
const DISHES_OF_ONE_PAGE = 50;
const TIMESTAMP = '2026-12-31T00:00:00.000Z';
const VALUES = { name: ' Борщ ', measure: 'portion', calories: '250' } as const;
const BODY = { name: 'Борщ', measure: 'portion', calories: 250 };
const FIRST_PLACE = { search: undefined, page: 1 };
const NOT_FOUND = new AppError({ code: ErrorCode.NotFound, message: 'Dish not found' });
const NOT_FOUND_STATE = { status: 'error', code: 'NOT_FOUND', message: 'Dish not found' };

const buildDish = (id: string, name = id): DishResponseDto => ({
  id,
  name,
  measure: 'portion',
  calories: 250,
  recipeId: null,
  areCaloriesFromRecipe: false,
  isIngredient: false,
  createdAt: TIMESTAMP,
  updatedAt: TIMESTAMP,
});

const findAll = vi.fn<DishesApi['findAll']>();
const create = vi.fn<DishesApi['create']>();
const update = vi.fn<DishesApi['update']>();
const remove = vi.fn<DishesApi['remove']>();
const PORTS = createFakeServerPorts({
  backendApi: { dishes: { findAll, create, update, remove } },
});

const createDish = createCreateDishAction(PORTS);
const updateDish = createUpdateDishAction(PORTS);
const deleteDish = createDeleteDishAction(PORTS);

const answerWithDishes = (dishList: DishResponseDto[]): void => {
  findAll.mockImplementation(async ({ page = FIRST_PAGE, limit = PAGE_SIZE, search = '' }) => {
    const matchList = dishList.filter(({ name }) => name.includes(search));

    return {
      data: matchList.slice((page - FIRST_PAGE) * limit, page * limit),
      meta: { page, limit, total: matchList.length },
    };
  });
};

const buildDishList = (count: number): DishResponseDto[] =>
  Array.from({ length: count }, (_dish, index) => buildDish(`dish-${String(index)}`));

beforeEach(() => {
  create.mockResolvedValue(buildDish('new', 'Борщ'));
  update.mockResolvedValue(buildDish('new', 'Борщ'));
  answerWithDishes([buildDish('new', 'Борщ')]);
});

afterEach(() => {
  vi.resetAllMocks();
});

const SAVE_CASE_LIST = [
  {
    name: 'create',
    save: createDish,
    request: create,
    requestArgumentList: [BODY],
    changedPathList: [['/dishes']],
  },
  {
    name: 'update',
    save: async (input: CreateDishInput) => updateDish({ ...input, id: 'new', isNameOnly: false }),
    request: update,
    requestArgumentList: ['new', BODY],
    changedPathList: [['/dishes'], ['/recipes']],
  },
] as const;

describe.each(SAVE_CASE_LIST)(
  '$name a dish',
  ({ save, request, requestArgumentList, changedPathList }) => {
    it('sends whole calories and a clean name, and refreshes the list', async () => {
      expect(await save({ values: VALUES, place: FIRST_PLACE, locale: 'en' })).toEqual({
        status: 'success',
        place: FIRST_PLACE,
      });
      expect(request).toHaveBeenCalledExactlyOnceWith(...requestArgumentList);
      expect(revalidatePath.mock.calls).toEqual(changedPathList);
    });

    it('answers with the page that holds the dish', async () => {
      answerWithDishes([...buildDishList(DISHES_OF_TWO_PAGES), buildDish('new', 'Борщ')]);

      expect(await save({ values: VALUES, place: FIRST_PLACE, locale: 'en' })).toMatchObject({
        place: { search: undefined, page: 2 },
      });
    });

    it('keeps a search that finds the dish, and drops one that does not', async () => {
      answerWithDishes([buildDish('other', 'Салат'), buildDish('new', 'Борщ')]);

      expect(
        await save({ values: VALUES, place: { search: 'Бор', page: 1 }, locale: 'en' }),
      ).toMatchObject({ place: { search: 'Бор', page: 1 } });
      expect(
        await save({ values: VALUES, place: { search: 'Сал', page: 1 }, locale: 'en' }),
      ).toMatchObject({ place: { search: undefined, page: 1 } });
    });

    it('stays in place when the list cannot be read after the save', async () => {
      const place = { search: 'Бор', page: 2 };
      findAll.mockRejectedValue(new AppError({ code: UNKNOWN_ERROR_CODE, message: 'Down' }));

      expect(await save({ values: VALUES, place, locale: 'en' })).toEqual({
        status: 'success',
        place,
      });
    });

    it('refuses wrong values before it calls the API', async () => {
      const values = { ...VALUES, calories: '10001' };

      expect(await save({ values, place: FIRST_PLACE, locale: 'en' })).toEqual({
        status: 'error',
        code: 'VALIDATION_ERROR',
      });
      expect(request).not.toHaveBeenCalled();
    });

    it('reports a refusal of the API and refreshes nothing', async () => {
      request.mockRejectedValue(NOT_FOUND);

      expect(await save({ values: VALUES, place: FIRST_PLACE, locale: 'en' })).toEqual(
        NOT_FOUND_STATE,
      );
      expect(revalidatePath).not.toHaveBeenCalled();
    });
  },
);

describe('a change of the name alone', () => {
  it('sends no calories, which the API would compare with those of the recipe', async () => {
    await updateDish({
      id: 'new',
      values: VALUES,
      isNameOnly: true,
      place: FIRST_PLACE,
      locale: 'en',
    });

    expect(update).toHaveBeenCalledExactlyOnceWith('new', { name: 'Борщ' });
  });
});

describe('delete a dish', () => {
  it('stays on a page that still has dishes', async () => {
    answerWithDishes(buildDishList(DISHES_OF_TWO_PAGES));

    expect(
      await deleteDish({ id: 'new', place: { search: undefined, page: 2 }, locale: 'en' }),
    ).toEqual({ status: 'success' });
    expect(remove).toHaveBeenCalledExactlyOnceWith('new');
    expect(revalidatePath.mock.calls).toEqual([['/dishes'], ['/recipes']]);
    expect(redirect).not.toHaveBeenCalled();
  });

  it('opens the page before after the last dish of the last page, with the search', async () => {
    answerWithDishes(buildDishList(DISHES_OF_ONE_PAGE));

    await deleteDish({ id: 'new', place: { search: 'dish', page: 2 }, locale: 'uk' });

    expect(redirect).toHaveBeenCalledExactlyOnceWith({
      href: { pathname: '/dishes', query: { search: 'dish' } },
      locale: 'uk',
    });
  });

  it('stays in place when the list cannot be read after the delete', async () => {
    findAll.mockRejectedValue(new AppError({ code: UNKNOWN_ERROR_CODE, message: 'Down' }));

    expect(
      await deleteDish({ id: 'new', place: { search: undefined, page: 2 }, locale: 'en' }),
    ).toEqual({ status: 'success' });
  });

  it('reports a refusal of the API and refreshes nothing', async () => {
    remove.mockRejectedValue(NOT_FOUND);

    expect(await deleteDish({ id: 'new', place: FIRST_PLACE, locale: 'en' })).toEqual(
      NOT_FOUND_STATE,
    );
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
