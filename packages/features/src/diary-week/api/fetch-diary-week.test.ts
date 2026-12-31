import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { FoodDiaryApi } from '@supertool/core/src/ports/backend-api';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import { fetchDiaryWeek } from './fetch-diary-week';

const { redirect } = vi.hoisted(() => ({ redirect: vi.fn() }));

vi.mock('server-only', () => ({}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect }));

const DATE = '2026-12-21';
const CURRENT_WEEK = { todayDate: '2026-12-31', dayList: [] };
const EARLIER_WEEK = {
  todayDate: '2026-12-31',
  dayList: [
    {
      date: DATE,
      isToday: false,
      isOpen: true,
      entryCount: 0,
      calories: 0,
      dailyLimit: null,
    },
  ],
};

const getCurrentWeek = vi.fn<FoodDiaryApi['getCurrentWeek']>();
const getWeek = vi.fn<FoodDiaryApi['getWeek']>();
const { foodDiary: API } = createFakeBackendApi({ foodDiary: { getCurrentWeek, getWeek } });

beforeEach(() => {
  getCurrentWeek.mockResolvedValue(CURRENT_WEEK);
  getWeek.mockResolvedValue(EARLIER_WEEK);
});

afterEach(() => {
  vi.resetAllMocks();
});

describe('fetchDiaryWeek', () => {
  it('reads the current week with one request when the address has none', async () => {
    const result = await fetchDiaryWeek(API, undefined, 'en');

    expect(result).toEqual({ status: 'success', week: CURRENT_WEEK });
    expect(getCurrentWeek).toHaveBeenCalledOnce();
    expect(getWeek).not.toHaveBeenCalled();
  });

  it('reads the week of the address with one request', async () => {
    const result = await fetchDiaryWeek(API, DATE, 'en');

    expect(result).toEqual({ status: 'success', week: EARLIER_WEEK });
    expect(getWeek).toHaveBeenCalledExactlyOnceWith(DATE);
    expect(getCurrentWeek).not.toHaveBeenCalled();
  });

  it('opens the current week for a week that the API refuses', async () => {
    getWeek.mockRejectedValue(
      new AppError({ code: ErrorCode.ValidationError, message: 'After today' }),
    );

    expect(await fetchDiaryWeek(API, '2999-01-01', 'en')).toEqual({
      status: 'success',
      week: CURRENT_WEEK,
    });
    expect(getCurrentWeek).toHaveBeenCalledOnce();
  });

  it('reports a week that cannot be read', async () => {
    getWeek.mockRejectedValue(new AppError({ code: UNKNOWN_ERROR_CODE, message: 'Down' }));

    expect(await fetchDiaryWeek(API, DATE, 'en')).toEqual({ status: 'error' });
    expect(getCurrentWeek).not.toHaveBeenCalled();
  });

  it('opens the sign-in when the session has ended', async () => {
    getCurrentWeek.mockRejectedValue(
      new AppError({ code: ErrorCode.Unauthorized, message: 'Signed out' }),
    );

    await fetchDiaryWeek(API, undefined, 'en');

    expect(redirect).toHaveBeenCalledExactlyOnceWith({ href: '/sign-in', locale: 'en' });
  });
});
