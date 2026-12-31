import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { DiaryWeekResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import type { FoodDiaryApi } from '@supertool/core/src/ports/backend-api';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import { TestMessages } from './test-support/TestMessages';
import { WeekScreen } from './WeekScreen';

vi.mock('server-only', () => ({}));

vi.mock('next/navigation', () => ({ unstable_rethrow: vi.fn() }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', async () => {
  const { createElement } = await import('react');

  return {
    Link: ({ href, ...props }: { href: { pathname: string; query: { date: string } } }) =>
      createElement('a', {
        ...props,
        href: `${href.pathname}?date=${href.query.date}`,
      }),
    redirect: vi.fn(),
    useRouter: () => ({ replace: vi.fn() }),
  };
});

const OPEN_DAY = { isToday: false, isOpen: true, dailyLimit: 1800 };
const CLOSED_DAY = { ...OPEN_DAY, isOpen: false, entryCount: 0, calories: 0 };
const WEEK: DiaryWeekResponseDto = {
  todayDate: '2027-01-01',
  dayList: [
    { ...OPEN_DAY, date: '2026-12-28', entryCount: 1, calories: 900, dailyLimit: null },
    { ...OPEN_DAY, date: '2026-12-29', entryCount: 0, calories: 0, dailyLimit: 2000 },
    { ...OPEN_DAY, date: '2026-12-30', entryCount: 2, calories: 2000, dailyLimit: 2000 },
    { ...OPEN_DAY, date: '2026-12-31', entryCount: 2, calories: 2150, dailyLimit: 2000 },
    { ...OPEN_DAY, date: '2027-01-01', isToday: true, entryCount: 1, calories: 1900 },
    { ...CLOSED_DAY, date: '2027-01-02' },
    { ...CLOSED_DAY, date: '2027-01-03' },
  ],
};

const getCurrentWeek = vi.fn<FoodDiaryApi['getCurrentWeek']>();
const getWeek = vi.fn<FoodDiaryApi['getWeek']>();
const { foodDiary: API } = createFakeBackendApi({ foodDiary: { getCurrentWeek, getWeek } });

const renderScreen = async (date?: string) =>
  act(async () =>
    render(<WeekScreen foodDiaryApi={API} date={date} locale="en" />, { wrapper: TestMessages }),
  );

const getHeadingList = (): (string | null)[] =>
  screen.getAllByRole('heading').map(({ textContent }) => textContent);

beforeEach(() => {
  getCurrentWeek.mockResolvedValue(WEEK);
});

afterEach(() => {
  vi.resetAllMocks();
});

describe('WeekScreen', () => {
  it('shows the days with their totals and states', async () => {
    await renderScreen();

    expect(getHeadingList()).toEqual(['Week', 'December 28, 2026 – January 3, 2027']);
    expect(screen.getAllByRole('listitem').map(({ textContent }) => textContent)).toEqual([
      'MondayDecember 28900 kcalNo limit',
      'TuesdayDecember 29Not recorded',
      'WednesdayDecember 302,000 kcalWithin the limit',
      'ThursdayDecember 312,150 kcalOver the limit by 150 kcal',
      'FridayJanuary 11,900 kcalIn progressOver the limit by 100 kcal',
      'SaturdayJanuary 2',
      'SundayJanuary 3',
    ]);
  });

  it('opens the past days and today by their dates, but no closed day', async () => {
    await renderScreen();
    const linkList = screen.getAllByRole('link');

    expect(linkList.map((link) => link.getAttribute('href'))).toEqual([
      '/diary?date=2026-12-28',
      '/diary?date=2026-12-29',
      '/diary?date=2026-12-30',
      '/diary?date=2026-12-31',
      '/diary?date=2027-01-01',
    ]);
    expect(linkList.map((link) => link.getAttribute('aria-current'))).toEqual([
      null,
      null,
      null,
      null,
      'date',
    ]);
  });

  it('reads the week of the address', async () => {
    getWeek.mockResolvedValue(WEEK);
    await renderScreen('2026-12-28');

    expect(getWeek).toHaveBeenCalledWith('2026-12-28');
    expect(getCurrentWeek).not.toHaveBeenCalled();
  });

  it('shows an error and no days when the week cannot be read', async () => {
    getCurrentWeek.mockRejectedValue(new AppError({ code: UNKNOWN_ERROR_CODE, message: 'Down' }));
    await renderScreen();

    expect(getHeadingList()).toEqual(['Week', 'The week could not be loaded']);
    expect(screen.queryByRole('listitem')).toBeNull();
  });
});
