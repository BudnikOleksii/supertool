import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import type { FoodDiaryApi } from '@supertool/core/src/ports/backend-api';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { createSetDailyLimitAction } from './create-set-daily-limit-action';

const { revalidatePath } = vi.hoisted(() => ({ revalidatePath: vi.fn() }));

vi.mock('next/cache', () => ({ revalidatePath }));

vi.mock('server-only', () => ({}));

const TODAY = '2026-12-31';
const setDailyLimit = vi.fn<FoodDiaryApi['setDailyLimit']>();
const setLimit = createSetDailyLimitAction(
  createFakeServerPorts({ backendApi: { foodDiary: { setDailyLimit } } }),
);

afterEach(() => {
  vi.resetAllMocks();
});

describe('set the daily limit', () => {
  it.each([
    { calories: ' 1 ', sent: 1, startDate: TODAY, isDayOver: false },
    { calories: '10000', sent: 10_000, startDate: '2027-01-01', isDayOver: true },
  ])(
    'sends "$calories" and compares the shown day with $startDate',
    async ({ calories, sent, startDate, isDayOver }) => {
      setDailyLimit.mockResolvedValue({ calories: sent, startDate });

      expect(await setLimit({ values: { calories }, shownDate: TODAY })).toEqual({
        status: 'success',
        isDayOver,
      });
      expect(setDailyLimit).toHaveBeenCalledExactlyOnceWith({ calories: sent });
      expect(revalidatePath.mock.calls).toEqual([['/diary'], ['/week']]);
    },
  );

  it.each(['', '0', '10001', '1.5', '-1', '1e3', 'abc'])(
    'refuses "%s" before the API is called',
    async (calories) => {
      expect(await setLimit({ values: { calories }, shownDate: TODAY })).toEqual({
        status: 'error',
        code: 'VALIDATION_ERROR',
      });
      expect(setDailyLimit).not.toHaveBeenCalled();
    },
  );

  it('reports a failure and refreshes nothing', async () => {
    setDailyLimit.mockRejectedValue(new AppError({ code: UNKNOWN_ERROR_CODE, message: 'Down' }));

    expect(await setLimit({ values: { calories: '2000' }, shownDate: TODAY })).toMatchObject({
      status: 'error',
      code: UNKNOWN_ERROR_CODE,
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
