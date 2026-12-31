import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { DiaryEntryResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { FoodDiaryApi } from '@supertool/core/src/ports/backend-api';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import type { ShownDay } from '../model/shown-day';

import { createDeleteEntryAction } from './create-delete-entry-action';
import { createRecordFoodAction } from './create-record-food-action';
import { createUpdateEntryAction } from './create-update-entry-action';

const { revalidatePath } = vi.hoisted(() => ({ revalidatePath: vi.fn() }));

vi.mock('next/cache', () => ({ revalidatePath }));

vi.mock('server-only', () => ({}));

const DATE = '2026-12-30';
const TIMESTAMP = '2026-12-30T10:00:00.000Z';
const ENTRY: DiaryEntryResponseDto = {
  id: 'entry-1',
  date: DATE,
  dishId: null,
  name: 'Apple',
  measure: null,
  caloriesPerMeasure: null,
  quantity: null,
  calories: 80,
  createdAt: TIMESTAMP,
  updatedAt: TIMESTAMP,
};
const SHOWN_DAY: ShownDay = { date: DATE, isInAddress: true };
const TODAY_WITHOUT_ADDRESS: ShownDay = { date: DATE, isInAddress: false };
const NOT_FOUND = new AppError({ code: ErrorCode.NotFound, message: 'Entry not found' });

const getToday = vi.fn<FoodDiaryApi['getToday']>();
const createEntry = vi.fn<FoodDiaryApi['createEntry']>();
const updateEntry = vi.fn<FoodDiaryApi['updateEntry']>();
const removeEntry = vi.fn<FoodDiaryApi['removeEntry']>();
const PORTS = createFakeServerPorts({
  backendApi: { foodDiary: { getToday, createEntry, updateEntry, removeEntry } },
});

const recordFood = createRecordFoodAction(PORTS);
const changeEntry = createUpdateEntryAction(PORTS);
const deleteEntry = createDeleteEntryAction(PORTS);

const answerToday = (date: string): void => {
  getToday.mockResolvedValue({ date, isToday: true, entryList: [], calories: 0, dailyLimit: null });
};

beforeEach(() => {
  createEntry.mockResolvedValue(ENTRY);
  updateEntry.mockResolvedValue(ENTRY);
  removeEntry.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.resetAllMocks();
});

const CASE_LIST = [
  {
    name: 'record food',
    run: async (shownDay: ShownDay) =>
      recordFood({ values: { calories: '80', name: ' Apple ' }, shownDay }),
    request: createEntry,
    requestArgumentList: [{ date: DATE, calories: 80, name: 'Apple' }],
  },
  {
    name: 'correct an entry',
    run: async (shownDay: ShownDay) =>
      changeEntry({
        id: 'entry-1',
        change: { measure: 'portion', values: { quantity: '1,5' } },
        shownDay,
      }),
    request: updateEntry,
    requestArgumentList: ['entry-1', { quantity: 1.5 }],
  },
  {
    name: 'delete an entry',
    run: async (shownDay: ShownDay) => deleteEntry({ id: 'entry-1', shownDay }),
    request: removeEntry,
    requestArgumentList: ['entry-1'],
  },
] as const;

describe.each(CASE_LIST)('$name', ({ run, request, requestArgumentList }) => {
  it('sends the request once and refreshes the page', async () => {
    expect(await run(SHOWN_DAY)).toEqual({ status: 'success', isDayOver: false });
    expect(request).toHaveBeenCalledExactlyOnceWith(...requestArgumentList);
    expect(revalidatePath.mock.calls).toEqual([['/diary'], ['/week']]);
  });

  it.each([
    ['2026-12-30', false],
    ['2026-12-31', true],
  ])('compares the day of an address without a date with today, %s', async (today, isDayOver) => {
    answerToday(today);

    expect(await run(TODAY_WITHOUT_ADDRESS)).toEqual({ status: 'success', isDayOver });
  });

  it('stays a success when today cannot be read', async () => {
    getToday.mockRejectedValue(new AppError({ code: UNKNOWN_ERROR_CODE, message: 'Down' }));

    expect(await run(TODAY_WITHOUT_ADDRESS)).toEqual({ status: 'success', isDayOver: false });
  });

  it('reports a refusal of the API and refreshes nothing', async () => {
    request.mockRejectedValue(NOT_FOUND);

    expect(await run(SHOWN_DAY)).toMatchObject({ status: 'error', code: 'NOT_FOUND' });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe('wrong values', () => {
  it('are refused before the API is called', async () => {
    const refusal = { status: 'error', code: 'VALIDATION_ERROR' };

    expect(
      await recordFood({ values: { calories: '10001', name: '' }, shownDay: SHOWN_DAY }),
    ).toEqual(refusal);
    expect(
      await changeEntry({
        id: 'entry-1',
        change: { measure: 'hundredGrams', values: { quantity: '1.5' } },
        shownDay: SHOWN_DAY,
      }),
    ).toEqual(refusal);
    expect(createEntry).not.toHaveBeenCalled();
    expect(updateEntry).not.toHaveBeenCalled();
  });
});
