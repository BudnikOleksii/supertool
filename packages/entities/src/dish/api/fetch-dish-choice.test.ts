import { afterEach, describe, expect, it, vi } from 'vitest';

import type { DishResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import type { DishesApi } from '@supertool/core/src/ports/backend-api';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import { fetchDishChoice } from './fetch-dish-choice';

vi.mock('server-only', () => ({}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect: vi.fn() }));

const PAGE_OFFSET = 1;
const MISSING = Number.NaN;
const DISH_COUNT = 201;
const TIMESTAMP = '2026-12-31T00:00:00.000Z';
const DISH_LIST = Array.from({ length: DISH_COUNT }, (_item, index): DishResponseDto => ({
  id: `dish-${index}`,
  name: 'Soup',
  measure: 'portion',
  calories: 100,
  recipeId: null,
  areCaloriesFromRecipe: false,
  isIngredient: false,
  createdAt: TIMESTAMP,
  updatedAt: TIMESTAMP,
}));

const findAll = vi.fn<DishesApi['findAll']>();
const { dishes: API } = createFakeBackendApi({ dishes: { findAll } });

const answerWith = (dishList: DishResponseDto[]): void => {
  findAll.mockImplementation(async ({ page = MISSING, limit = MISSING }) => ({
    data: dishList.slice((page - PAGE_OFFSET) * limit, page * limit),
    meta: { page, limit, total: dishList.length },
  }));
};

afterEach(() => {
  vi.resetAllMocks();
});

describe('fetchDishChoice', () => {
  it('reads every page, the dishes recorded most first', async () => {
    answerWith(DISH_LIST);

    expect(await fetchDishChoice(API, 'en')).toEqual({ status: 'success', dishList: DISH_LIST });
    expect(findAll.mock.calls).toEqual([
      [{ page: 1, limit: 100, sortBy: 'mostRecorded' }],
      [{ page: 2, limit: 100, sortBy: 'mostRecorded' }],
      [{ page: 3, limit: 100, sortBy: 'mostRecorded' }],
    ]);
  });

  it('reads one page for a person without dishes', async () => {
    answerWith([]);

    expect(await fetchDishChoice(API, 'en')).toEqual({ status: 'success', dishList: [] });
    expect(findAll).toHaveBeenCalledOnce();
  });

  it('reports a failure', async () => {
    findAll.mockRejectedValue(new AppError({ code: UNKNOWN_ERROR_CODE, message: 'Down' }));

    expect(await fetchDishChoice(API, 'en')).toEqual({ status: 'error' });
  });
});
