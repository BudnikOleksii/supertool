import type { ComponentProps } from 'react';

import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  DiaryDayResponseDto,
  DiaryEntryResponseDto,
  DishResponseDto,
} from '@supertool/core/src/api-contract/types.gen';
import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import type { DishesApi, FoodDiaryApi } from '@supertool/core/src/ports/backend-api';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import { DiaryScreen } from './DiaryScreen';
import { TestMessages } from './test-support/TestMessages';

vi.mock('server-only', () => ({}));

vi.mock('next/navigation', () => ({ unstable_rethrow: vi.fn() }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: 'a',
  redirect: vi.fn(),
  useRouter: () => ({ replace: vi.fn() }),
}));

type Props = ComponentProps<typeof DiaryScreen>;

const TIMESTAMP = '2026-12-31T00:00:00.000Z';
const ENTRY: DiaryEntryResponseDto = {
  id: 'entry-1',
  date: '2026-12-31',
  dishId: null,
  name: 'Apple',
  measure: null,
  caloriesPerMeasure: null,
  quantity: null,
  calories: 80,
  createdAt: TIMESTAMP,
  updatedAt: TIMESTAMP,
};
const TODAY: DiaryDayResponseDto = {
  date: '2026-12-31',
  isToday: true,
  entryList: [],
  calories: 0,
  dailyLimit: null,
};
const YESTERDAY = {
  ...TODAY,
  date: '2026-12-30',
  isToday: false,
  entryList: [ENTRY],
  calories: 80,
};
const SHOWN_DAY = { date: YESTERDAY.date, isInAddress: true };
const DONE = { status: 'success', isDayOver: false } as const;

const getToday = vi.fn<FoodDiaryApi['getToday']>();
const getDay = vi.fn<FoodDiaryApi['getDay']>();
const findAll = vi.fn<DishesApi['findAll']>();
const { foodDiary: API, dishes: DISHES_API } = createFakeBackendApi({
  foodDiary: { getToday, getDay },
  dishes: { findAll },
});
const recordAction = vi.fn<Props['recordFoodAction']>();
const recordDishAction = vi.fn<Props['recordDishAction']>();
const setLimitAction = vi.fn<Props['setDailyLimitAction']>();
const updateAction = vi.fn<Props['updateEntryAction']>();
const deleteAction = vi.fn<Props['deleteEntryAction']>();

const answerDishes = (data: DishResponseDto[]): void => {
  findAll.mockResolvedValue({ data, meta: { page: 1, limit: 100, total: data.length } });
};

const renderScreen = async (date?: string) =>
  act(async () =>
    render(
      <DiaryScreen
        foodDiaryApi={API}
        dishesApi={DISHES_API}
        date={date}
        locale="en"
        recordFoodAction={recordAction}
        recordDishAction={recordDishAction}
        recordNewDishAction={vi.fn()}
        setDailyLimitAction={setLimitAction}
        updateEntryAction={updateAction}
        deleteEntryAction={deleteAction}
      />,
      { wrapper: TestMessages },
    ),
  );

const press = async (name: string): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }));
  });
};

const getHeadingList = (): (string | null)[] =>
  screen.getAllByRole('heading').map(({ textContent }) => textContent);

beforeEach(() => {
  getToday.mockResolvedValue(TODAY);
  getDay.mockResolvedValue(YESTERDAY);
  answerDishes([]);
  recordAction.mockResolvedValue(DONE);
  setLimitAction.mockResolvedValue(DONE);
  updateAction.mockResolvedValue(DONE);
  deleteAction.mockResolvedValue(DONE);
});

afterEach(() => {
  vi.resetAllMocks();
});

describe('DiaryScreen', () => {
  it('opens an empty today with the total 0, a hint and the form', async () => {
    await renderScreen();

    expect(getHeadingList()).toEqual([
      'Diary',
      'Today, Thursday, December 31, 2026',
      'Nothing recorded yet',
    ]);
    expect(screen.getByRole('status').textContent).toBe('0 kcal');
    screen.getByRole('form', { name: 'Record food' });
  });

  it('shows the day of the address with its total and entries', async () => {
    await renderScreen(YESTERDAY.date);

    expect(getHeadingList()).toEqual(['Diary', 'Wednesday, December 30, 2026']);
    expect(screen.getByRole('status').textContent).toBe('80 kcalNo limit');
    expect(screen.queryByRole('button', { name: 'Set a daily limit' })).toBeNull();
    expect(screen.getAllByRole('listitem').map(({ textContent }) => textContent)).toEqual([
      'Apple80 kcal',
    ]);
  });

  it.each([
    { calories: 600, text: '600 of 2,000 kcal1,400 left' },
    { calories: 2000, text: '2,000 of 2,000 kcal0 left' },
    { calories: 2150, text: '2,150 of 2,000 kcal150 kcal over the limit' },
  ])('compares $calories kcal with the limit of the day', async ({ calories, text }) => {
    getToday.mockResolvedValue({ ...TODAY, calories, dailyLimit: 2000 });
    await renderScreen();

    expect(screen.getByRole('status').textContent).toBe(text);
  });

  it('shows the limit of a past day, but does not let it change', async () => {
    getDay.mockResolvedValue({ ...YESTERDAY, dailyLimit: 1800 });
    await renderScreen(YESTERDAY.date);

    expect(screen.getByRole('status').textContent).toBe('80 of 1,800 kcal1,720 left');
    expect(screen.queryByRole('button', { name: 'Change the daily limit' })).toBeNull();
  });

  it('sets the limit of today with the action of its host', async () => {
    await renderScreen();
    await press('Set a daily limit');
    fireEvent.change(screen.getByLabelText('Limit for a day, kcal'), { target: { value: '2000' } });
    await press('Save');

    expect(setLimitAction).toHaveBeenCalledExactlyOnceWith({
      values: { calories: '2000' },
      shownDate: TODAY.date,
    });
  });

  it('shows an error and no form when the day cannot be read', async () => {
    getToday.mockRejectedValue(new AppError({ code: UNKNOWN_ERROR_CODE, message: 'Down' }));
    await renderScreen();

    expect(getHeadingList()).toEqual(['Diary', 'The day could not be loaded']);
    expect(screen.queryByRole('form')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('shows an error and no form when the dishes cannot be read', async () => {
    findAll.mockRejectedValue(new AppError({ code: UNKNOWN_ERROR_CODE, message: 'Down' }));
    await renderScreen();

    expect(getHeadingList()).toEqual(['Diary', 'The day could not be loaded']);
    expect(screen.queryByRole('form')).toBeNull();
  });

  it('offers the dishes of the person', async () => {
    answerDishes([
      {
        id: 'soup',
        name: 'Soup',
        measure: 'portion',
        calories: 125,
        recipeId: null,
        areCaloriesFromRecipe: false,
        isIngredient: false,
        createdAt: TIMESTAMP,
        updatedAt: TIMESTAMP,
      },
    ]);
    await renderScreen();
    fireEvent.click(screen.getByRole('combobox', { name: 'Dish, Choose a dish' }));

    screen.getByRole('option', { name: 'Soup 125 kcal per portion' });
  });

  it('records food for the shown day with the action of its host', async () => {
    await renderScreen(YESTERDAY.date);

    fireEvent.change(screen.getByLabelText('Calories, kcal'), { target: { value: '50' } });
    await press('Record');

    expect(recordAction).toHaveBeenCalledExactlyOnceWith({
      values: { calories: '50', name: '' },
      shownDay: SHOWN_DAY,
    });
  });

  it('corrects and deletes an entry with the actions of its host', async () => {
    await renderScreen(YESTERDAY.date);

    await press('Edit “Apple”');
    await press('Save');
    await press('Delete “Apple”');
    await press('Delete');

    expect(updateAction).toHaveBeenCalledExactlyOnceWith({
      id: ENTRY.id,
      change: { measure: null, values: { calories: '80', name: 'Apple' } },
      shownDay: SHOWN_DAY,
    });
    expect(deleteAction).toHaveBeenCalledExactlyOnceWith({ id: ENTRY.id, shownDay: SHOWN_DAY });
  });
});
