import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  DiaryEntryResponseDto,
  DishResponseDto,
} from '@supertool/core/src/api-contract/types.gen';
import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { DishesApi, FoodDiaryApi } from '@supertool/core/src/ports/backend-api';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { createRecordDishAction } from './create-record-dish-action';
import { createRecordNewDishAction } from './create-record-new-dish-action';

const { revalidatePath } = vi.hoisted(() => ({ revalidatePath: vi.fn() }));

vi.mock('next/cache', () => ({ revalidatePath }));

vi.mock('server-only', () => ({}));

const DATE = '2026-12-30';
const SHOWN_DAY = { date: DATE, isInAddress: true };
const TIMESTAMP = '2026-12-30T10:00:00.000Z';
const DISH: DishResponseDto = {
  id: 'dish-1',
  name: 'Rice',
  measure: 'hundredGrams',
  calories: 85,
  recipeId: null,
  areCaloriesFromRecipe: false,
  isIngredient: false,
  createdAt: TIMESTAMP,
  updatedAt: TIMESTAMP,
};
const ENTRY: DiaryEntryResponseDto = {
  id: 'entry-1',
  date: DATE,
  dishId: DISH.id,
  name: DISH.name,
  measure: DISH.measure,
  caloriesPerMeasure: DISH.calories,
  quantity: 150,
  calories: 128,
  createdAt: TIMESTAMP,
  updatedAt: TIMESTAMP,
};
const ENTRY_BODY = { date: DATE, dishId: DISH.id, quantity: 150 };
const NEW_DISH = {
  name: ' Rice ',
  measure: 'hundredGrams',
  calories: '85',
  quantity: '150',
} as const;
const DONE = { status: 'success', isDayOver: false };
const NOT_FOUND = new AppError({ code: ErrorCode.NotFound, message: 'Dish not found' });
const DOWN = new AppError({ code: UNKNOWN_ERROR_CODE, message: 'Down' });

const createDish = vi.fn<DishesApi['create']>();
const createEntry = vi.fn<FoodDiaryApi['createEntry']>();
const PORTS = createFakeServerPorts({
  backendApi: { dishes: { create: createDish }, foodDiary: { createEntry } },
});
const recordDish = createRecordDishAction(PORTS);
const recordNewDish = createRecordNewDishAction(PORTS);

const recordRice = async (quantity: string) =>
  recordDish({
    dishId: DISH.id,
    measure: 'hundredGrams',
    values: { quantity },
    shownDay: SHOWN_DAY,
  });

const getRefreshedPathList = () => revalidatePath.mock.calls.flat();

beforeEach(() => {
  createDish.mockResolvedValue(DISH);
  createEntry.mockResolvedValue(ENTRY);
});

afterEach(() => {
  vi.resetAllMocks();
});

describe('record a dish', () => {
  it('sends the dish and the quantity for the shown day', async () => {
    expect(await recordRice('150')).toEqual(DONE);
    expect(createEntry).toHaveBeenCalledExactlyOnceWith(ENTRY_BODY);
    expect(getRefreshedPathList()).toEqual(['/diary', '/week']);
  });

  it('refreshes the list when the dish no longer exists', async () => {
    createEntry.mockRejectedValue(NOT_FOUND);

    expect(await recordRice('150')).toMatchObject({ status: 'error', code: 'NOT_FOUND' });
    expect(getRefreshedPathList()).toEqual(['/diary']);
  });

  it('refuses a wrong quantity before the API is called', async () => {
    expect(await recordRice('1.5')).toEqual({ status: 'error', code: 'VALIDATION_ERROR' });
    expect(createEntry).not.toHaveBeenCalled();
  });
});

describe('record a new dish', () => {
  it('stores the dish and records it', async () => {
    expect(await recordNewDish({ values: NEW_DISH, shownDay: SHOWN_DAY })).toEqual(DONE);
    expect(createDish).toHaveBeenCalledExactlyOnceWith({
      name: 'Rice',
      measure: 'hundredGrams',
      calories: 85,
    });
    expect(createEntry).toHaveBeenCalledExactlyOnceWith(ENTRY_BODY);
    expect(getRefreshedPathList()).toContain('/dishes');
  });

  it('names the stored dish when its entry failed', async () => {
    createEntry.mockRejectedValue(DOWN);

    expect(await recordNewDish({ values: NEW_DISH, shownDay: SHOWN_DAY })).toMatchObject({
      status: 'error',
      code: UNKNOWN_ERROR_CODE,
      storedDish: DISH,
    });
    expect(getRefreshedPathList()).toEqual(['/dishes', '/diary']);
  });

  it('does not name the stored dish when it was deleted before its entry', async () => {
    createEntry.mockRejectedValue(NOT_FOUND);

    const result = await recordNewDish({ values: NEW_DISH, shownDay: SHOWN_DAY });

    expect(result).toMatchObject({ status: 'error', code: 'NOT_FOUND' });
    expect(result).not.toHaveProperty('storedDish');
  });

  it('records nothing when the dish was not stored', async () => {
    createDish.mockRejectedValue(DOWN);

    const result = await recordNewDish({ values: NEW_DISH, shownDay: SHOWN_DAY });

    expect(result).toMatchObject({ status: 'error', code: UNKNOWN_ERROR_CODE });
    expect(result).not.toHaveProperty('storedDish');
    expect(createEntry).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it.each([{ name: ' ' }, { calories: '10001' }, { quantity: '1.5' }])(
    'refuses %o before the API is called',
    async (override) => {
      const values = { ...NEW_DISH, ...override };

      expect(await recordNewDish({ values, shownDay: SHOWN_DAY })).toEqual({
        status: 'error',
        code: 'VALIDATION_ERROR',
      });
      expect(createDish).not.toHaveBeenCalled();
    },
  );
});
