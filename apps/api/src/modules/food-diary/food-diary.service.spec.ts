import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { DiaryEntryResponseDto } from './dtos/diary-entry-response.dto';

import { ENV } from '../../app/env.schema';
import { DishesService } from '../dishes/dishes.service';
import { FoodDiaryRepository } from './food-diary.repository';
import { FoodDiaryService } from './food-diary.service';

const USER_ID = 'user-id';
const MOMENT = '2026-12-28T22:30:00Z';
const TIMESTAMP = '2026-12-28T22:30:00.000Z';
const TODAY = '2026-12-29';
const DISH = { id: 'dish-id', name: 'Soup', measure: 'portion', calories: 125 };
const DISH_ENTRY: DiaryEntryResponseDto = {
  id: 'entry-id',
  date: TODAY,
  dishId: DISH.id,
  name: DISH.name,
  measure: 'portion',
  caloriesPerMeasure: DISH.calories,
  quantity: 1,
  calories: 125,
  createdAt: TIMESTAMP,
  updatedAt: TIMESTAMP,
};
const FOOD_ENTRY: DiaryEntryResponseDto = {
  ...DISH_ENTRY,
  dishId: null,
  name: 'Apple',
  measure: null,
  caloriesPerMeasure: null,
  quantity: null,
  calories: 80,
};

const repository = {
  findAllByUserIdAndDateRange: vi.fn(),
  findOneByUserIdAndId: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  findDailyLimitsByUserIdAndDateRange: vi.fn(),
  saveDailyLimit: vi.fn(),
};
const dishesService = { findOne: vi.fn() };

const createService = async (timeZone = 'Europe/Kyiv'): Promise<FoodDiaryService> => {
  const moduleRef = await Test.createTestingModule({
    providers: [
      FoodDiaryService,
      { provide: FoodDiaryRepository, useValue: repository },
      { provide: DishesService, useValue: dishesService },
      { provide: ENV, useValue: { APP_TIME_ZONE: timeZone } },
    ],
  }).compile();

  return moduleRef.get(FoodDiaryService);
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers({ now: new Date(MOMENT), toFake: ['Date'] });
  dishesService.findOne.mockResolvedValue(DISH);
  repository.create.mockResolvedValue(DISH_ENTRY);
  repository.findDailyLimitsByUserIdAndDateRange.mockResolvedValue([]);
  repository.update.mockResolvedValue(DISH_ENTRY);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('FoodDiaryService: a day', () => {
  it.each([
    ['Europe/Kyiv', '2026-12-29'],
    ['America/New_York', '2026-12-28'],
  ])('takes today from the time zone %s', async (timeZone, date) => {
    const service = await createService(timeZone);
    repository.findAllByUserIdAndDateRange.mockResolvedValue([
      { ...DISH_ENTRY, date },
      { ...FOOD_ENTRY, date },
    ]);

    await expect(service.findToday(USER_ID)).resolves.toEqual({
      date,
      isToday: true,
      entryList: [
        { ...DISH_ENTRY, date },
        { ...FOOD_ENTRY, date },
      ],
      calories: DISH_ENTRY.calories + FOOD_ENTRY.calories,
      dailyLimit: null,
    });
    expect(repository.findAllByUserIdAndDateRange).toHaveBeenCalledWith(USER_ID, {
      dateFrom: date,
      dateTo: date,
    });
  });

  it('reads an earlier day without entries', async () => {
    const service = await createService();
    repository.findAllByUserIdAndDateRange.mockResolvedValue([]);

    await expect(service.findDay(USER_ID, '2000-01-01')).resolves.toEqual({
      date: '2000-01-01',
      isToday: false,
      entryList: [],
      calories: 0,
      dailyLimit: null,
    });
  });

  it.each(['2026-12-30', '1999-12-31', '2026-02-30', 'tomorrow'])(
    'refuses the day %s',
    async (date) => {
      const service = await createService();

      await expect(service.findDay(USER_ID, date)).rejects.toThrow(BadRequestException);
      expect(repository.findAllByUserIdAndDateRange).not.toHaveBeenCalled();
    },
  );
});

describe('FoodDiaryService: the daily limit', () => {
  it.each([
    ['Europe/Kyiv', '2026-12-29'],
    ['America/New_York', '2026-12-28'],
  ])('starts today in the time zone %s', async (timeZone, startDate) => {
    const service = await createService(timeZone);
    repository.saveDailyLimit.mockResolvedValue({ calories: 2000, startDate });

    await expect(service.setDailyLimit(USER_ID, { calories: 2000 })).resolves.toEqual({
      calories: 2000,
      startDate,
    });
    expect(repository.saveDailyLimit).toHaveBeenCalledExactlyOnceWith(USER_ID, {
      calories: 2000,
      startDate,
    });
  });
});

describe('FoodDiaryService: a new entry', () => {
  it('stores the values and the calculated calories of a dish', async () => {
    const service = await createService();

    await service.create(USER_ID, { date: TODAY, dishId: DISH.id, quantity: 0.5 });

    expect(dishesService.findOne).toHaveBeenCalledWith(USER_ID, DISH.id);
    expect(repository.create).toHaveBeenCalledWith({
      userId: USER_ID,
      date: TODAY,
      name: DISH.name,
      calories: 63,
      dishValues: {
        dishId: DISH.id,
        measure: DISH.measure,
        caloriesPerMeasure: DISH.calories,
        quantity: 0.5,
      },
    });
  });

  it.each([
    [undefined, null],
    ['', null],
    ['Apple', 'Apple'],
  ])('stores one-off food with the name %s', async (name, storedName) => {
    const service = await createService();

    await service.create(USER_ID, {
      date: TODAY,
      calories: 80,
      ...(name !== undefined && { name }),
    });

    expect(repository.create).toHaveBeenCalledWith({
      userId: USER_ID,
      date: TODAY,
      name: storedName,
      calories: 80,
      dishValues: null,
    });
    expect(dishesService.findOne).not.toHaveBeenCalled();
  });

  it.each([
    { dishId: DISH.id, quantity: 1, calories: 80 },
    { dishId: DISH.id, quantity: 1, name: 'Apple' },
    { dishId: DISH.id },
    { dishId: DISH.id, quantity: 100.5 },
    { quantity: 1, calories: 80 },
    { quantity: 1 },
    { name: 'Apple' },
    {},
  ])('refuses %o', async (values) => {
    const service = await createService();

    await expect(service.create(USER_ID, { date: TODAY, ...values })).rejects.toThrow(
      BadRequestException,
    );
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('refuses a dish that was deleted while the entry was stored', async () => {
    const service = await createService();
    repository.create.mockResolvedValue(null);

    await expect(
      service.create(USER_ID, { date: TODAY, dishId: DISH.id, quantity: 1 }),
    ).rejects.toThrow(NotFoundException);
  });
});

describe('FoodDiaryService: a change', () => {
  it('calculates with the calories of the entry, not of the dish', async () => {
    const service = await createService();
    repository.findOneByUserIdAndId.mockResolvedValue(DISH_ENTRY);

    await service.update(USER_ID, DISH_ENTRY.id, { quantity: 2 });

    expect(repository.update).toHaveBeenCalledWith(USER_ID, DISH_ENTRY.id, {
      quantity: 2,
      calories: 250,
    });
    expect(dishesService.findOne).not.toHaveBeenCalled();
  });

  it('removes the name of one-off food and changes its calories', async () => {
    const service = await createService();
    repository.findOneByUserIdAndId.mockResolvedValue(FOOD_ENTRY);

    await service.update(USER_ID, FOOD_ENTRY.id, { calories: 90, name: '' });

    expect(repository.update).toHaveBeenCalledWith(USER_ID, FOOD_ENTRY.id, {
      calories: 90,
      name: null,
    });
  });

  it.each([
    ['a dish entry', DISH_ENTRY, { calories: 80 }],
    ['a dish entry', DISH_ENTRY, { name: 'Apple' }],
    ['a dish entry', DISH_ENTRY, { quantity: 1.155 }],
    ['one-off food', FOOD_ENTRY, { quantity: 1 }],
  ])('refuses for %s a value that does not fit it (%#)', async (_name, entry, change) => {
    const service = await createService();
    repository.findOneByUserIdAndId.mockResolvedValue(entry);

    await expect(service.update(USER_ID, entry.id, change)).rejects.toThrow(BadRequestException);
    expect(repository.update).not.toHaveBeenCalled();
  });

  it('refuses an entry that does not exist, before and after the read', async () => {
    const service = await createService();
    repository.findOneByUserIdAndId.mockResolvedValueOnce(null).mockResolvedValueOnce(DISH_ENTRY);
    repository.update.mockResolvedValue(null);
    repository.delete.mockResolvedValue(false);

    await expect(service.update(USER_ID, 'entry-id', {})).rejects.toThrow(NotFoundException);
    await expect(service.update(USER_ID, 'entry-id', {})).rejects.toThrow(NotFoundException);
    await expect(service.delete(USER_ID, 'entry-id')).rejects.toThrow(NotFoundException);
  });
});
