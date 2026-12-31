import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { DishesApi, FoodDiaryApi } from '@supertool/core/src/ports/backend-api';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import {
  deleteEntry,
  recordDish,
  recordFood,
  recordNewDish,
  setDailyLimit,
  updateEntry,
} from './diary-manage';

const { createServerPorts, revalidatePath } = vi.hoisted(() => ({
  revalidatePath: vi.fn(),
  createServerPorts: vi.fn<() => Promise<Pick<ServerPorts, 'backendApi'>>>(),
}));

vi.mock('server-only', () => ({}));

vi.mock('next/cache', () => ({ revalidatePath }));

vi.mock('../composition/create-server-ports', () => ({ createServerPorts }));

const SHOWN_DAY = { date: '2026-12-31', isInAddress: true };
const VALUES = { calories: '80', name: 'Apple' };
const BODY = { calories: 80, name: 'Apple' };
const REFUSAL = new AppError({ code: ErrorCode.NotFound, message: 'Not found' });

const createDishRequest = vi.fn<DishesApi['create']>();
const createEntryRequest = vi.fn<FoodDiaryApi['createEntry']>();
const updateEntryRequest = vi.fn<FoodDiaryApi['updateEntry']>();
const setDailyLimitRequest = vi.fn<FoodDiaryApi['setDailyLimit']>();
const removeEntryRequest = vi.fn<FoodDiaryApi['removeEntry']>();

beforeEach(() => {
  createDishRequest.mockRejectedValue(REFUSAL);
  createEntryRequest.mockRejectedValue(REFUSAL);
  updateEntryRequest.mockRejectedValue(REFUSAL);
  setDailyLimitRequest.mockRejectedValue(REFUSAL);
  removeEntryRequest.mockRejectedValue(REFUSAL);
  createServerPorts.mockResolvedValue(
    createFakeServerPorts({
      backendApi: {
        dishes: { create: createDishRequest },
        foodDiary: {
          createEntry: createEntryRequest,
          updateEntry: updateEntryRequest,
          removeEntry: removeEntryRequest,
          setDailyLimit: setDailyLimitRequest,
        },
      },
    }),
  );
});

afterEach(() => {
  vi.resetAllMocks();
});

describe('the actions of the diary', () => {
  it('record dishes with the ports of the request', async () => {
    revalidatePath.mockReturnValue(undefined);
    const quantity = '2';

    await recordDish({
      dishId: 'dish-1',
      measure: 'portion',
      values: { quantity },
      shownDay: SHOWN_DAY,
    });
    await recordNewDish({
      values: { name: 'Soup', measure: 'portion', calories: '250', quantity },
      shownDay: SHOWN_DAY,
    });

    expect(createEntryRequest).toHaveBeenCalledExactlyOnceWith({
      date: SHOWN_DAY.date,
      dishId: 'dish-1',
      quantity: 2,
    });
    expect(createDishRequest).toHaveBeenCalledExactlyOnceWith({
      name: 'Soup',
      measure: 'portion',
      calories: 250,
    });
  });

  it('run with the ports of the request', async () => {
    const resultList = await Promise.all([
      recordFood({ values: VALUES, shownDay: SHOWN_DAY }),
      updateEntry({
        id: 'entry-1',
        change: { measure: null, values: VALUES },
        shownDay: SHOWN_DAY,
      }),
      deleteEntry({ id: 'entry-1', shownDay: SHOWN_DAY }),
      setDailyLimit({ values: { calories: '2000' }, shownDate: SHOWN_DAY.date }),
    ]);

    expect(resultList).toEqual(
      resultList.map(() => expect.objectContaining({ code: 'NOT_FOUND' })),
    );
    expect(createEntryRequest).toHaveBeenCalledExactlyOnceWith({ date: SHOWN_DAY.date, ...BODY });
    expect(updateEntryRequest).toHaveBeenCalledExactlyOnceWith('entry-1', BODY);
    expect(setDailyLimitRequest).toHaveBeenCalledExactlyOnceWith({ calories: 2000 });
    expect(removeEntryRequest).toHaveBeenCalledExactlyOnceWith('entry-1');
  });
});
