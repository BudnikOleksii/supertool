import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { FoodDiaryApi } from '@supertool/core/src/ports/backend-api';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import { fetchDiaryDay } from './fetch-diary-day';

const { redirect } = vi.hoisted(() => ({ redirect: vi.fn() }));

vi.mock('server-only', () => ({}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect }));

const TODAY = { date: '2026-12-31', isToday: true, entryList: [], calories: 0, dailyLimit: null };
const YESTERDAY = {
  date: '2026-12-30',
  isToday: false,
  entryList: [],
  calories: 0,
  dailyLimit: null,
};
const REFUSAL = new AppError({ code: ErrorCode.ValidationError, message: 'After today' });
const FAILURE = new AppError({ code: UNKNOWN_ERROR_CODE, message: 'Down' });

const getToday = vi.fn<FoodDiaryApi['getToday']>();
const getDay = vi.fn<FoodDiaryApi['getDay']>();
const { foodDiary: API } = createFakeBackendApi({ foodDiary: { getToday, getDay } });

beforeEach(() => {
  getToday.mockResolvedValue(TODAY);
  getDay.mockResolvedValue(YESTERDAY);
});

afterEach(() => {
  vi.resetAllMocks();
});

describe('fetchDiaryDay', () => {
  it('reads today of the API when the address has no day', async () => {
    expect(await fetchDiaryDay(API, undefined, 'en')).toEqual({
      status: 'success',
      day: TODAY,
      todayDate: TODAY.date,
    });
    expect(getDay).not.toHaveBeenCalled();
  });

  it('reads the day of the address, and today for the bounds', async () => {
    expect(await fetchDiaryDay(API, YESTERDAY.date, 'en')).toEqual({
      status: 'success',
      day: YESTERDAY,
      todayDate: TODAY.date,
    });
    expect(getDay).toHaveBeenCalledExactlyOnceWith(YESTERDAY.date);
  });

  it('opens today for a day that the API refuses', async () => {
    getDay.mockRejectedValue(REFUSAL);

    expect(await fetchDiaryDay(API, '2999-01-01', 'en')).toMatchObject({ day: TODAY });
  });

  it('reports a day that cannot be read', async () => {
    getDay.mockRejectedValue(FAILURE);

    expect(await fetchDiaryDay(API, YESTERDAY.date, 'en')).toEqual({ status: 'error' });
  });

  it('opens the sign-in when the session has ended', async () => {
    getToday.mockRejectedValue(
      new AppError({ code: ErrorCode.Unauthorized, message: 'Signed out' }),
    );

    await fetchDiaryDay(API, undefined, 'en');

    expect(redirect).toHaveBeenCalledExactlyOnceWith({ href: '/sign-in', locale: 'en' });
  });
});
