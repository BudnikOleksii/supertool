import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';

import type { DishMeasure } from '@supertool/config/src/api-limits/dish';
import { DIARY_MIN_DATE } from '@supertool/config/src/api-limits/food-diary';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { calculateEntryCalories } from '@supertool/core/src/primitives/calories/calculate-entry-calories';
import { checkIsCalendarDate } from '@supertool/core/src/primitives/date/calendar-date';

import type { Env } from '../../app/env.schema';
import type { CreateDiaryEntryDto } from './dtos/create-diary-entry.dto';
import type { DailyLimitResponseDto } from './dtos/daily-limit-response.dto';
import type { DiaryDayResponseDto } from './dtos/diary-day-response.dto';
import type { DiaryEntryResponseDto } from './dtos/diary-entry-response.dto';
import type { SetDailyLimitDto } from './dtos/set-daily-limit.dto';
import type { UpdateDiaryEntryDto } from './dtos/update-diary-entry.dto';
import type { CreateEntryInput, EntryChange } from './food-diary.repository';
import type { DishEntryInput, FoodEntryInput } from './parse-entry-input';

import { ENV } from '../../app/env.schema';
import { getDateInTimeZone } from '../../shared/dates/get-date-in-time-zone';
import { DishesService } from '../dishes/dishes.service';
import { findQuantityProblem } from './find-quantity-problem';
import { FoodDiaryRepository } from './food-diary.repository';
import { parseEntryInput } from './parse-entry-input';

interface ReadDayInput {
  userId: string;
  date: string;
  today: string;
}

const buildNotFound = (message: string): NotFoundException =>
  new NotFoundException({ code: ErrorCode.NotFound, message });

const buildRefusal = (message: string): BadRequestException =>
  new BadRequestException({ code: ErrorCode.ValidationError, message: [message] });

const checkDate = (date: string, today: string): void => {
  if (!checkIsCalendarDate(date) || date < DIARY_MIN_DATE || date > today) {
    throw buildRefusal(`date must be a calendar date from ${DIARY_MIN_DATE} to today`);
  }
};

const checkQuantity = (measure: DishMeasure, quantity: number): void => {
  const problem = findQuantityProblem(measure, quantity);

  if (problem !== null) {
    throw buildRefusal(problem);
  }
};

const normalizeName = (name: string | undefined): string | null => name || null;

const buildDishChange = (
  measure: DishMeasure,
  caloriesPerMeasure: number,
  { quantity, calories, name }: UpdateDiaryEntryDto,
): EntryChange => {
  if (calories !== undefined || name !== undefined) {
    throw buildRefusal('calories and name of a dish entry must not be changed');
  }

  if (quantity === undefined) {
    return {};
  }

  checkQuantity(measure, quantity);

  return { quantity, calories: calculateEntryCalories({ measure, caloriesPerMeasure, quantity }) };
};

const buildFoodChange = ({ quantity, calories, name }: UpdateDiaryEntryDto): EntryChange => {
  if (quantity !== undefined) {
    throw buildRefusal('quantity must not be sent for one-off food');
  }

  return { calories, name: name === undefined ? undefined : normalizeName(name) };
};

@Injectable()
export class FoodDiaryService {
  constructor(
    @Inject(FoodDiaryRepository) private readonly repository: FoodDiaryRepository,
    @Inject(DishesService) private readonly dishesService: DishesService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async findToday(userId: string): Promise<DiaryDayResponseDto> {
    const today = this.getToday();

    return this.readDay({ userId, date: today, today });
  }

  async findDay(userId: string, date: string): Promise<DiaryDayResponseDto> {
    const today = this.getToday();
    checkDate(date, today);

    return this.readDay({ userId, date, today });
  }

  async create(
    userId: string,
    { date, ...values }: CreateDiaryEntryDto,
  ): Promise<DiaryEntryResponseDto> {
    checkDate(date, this.getToday());
    const input = parseEntryInput(values);

    if (input.kind === 'wrong') {
      throw buildRefusal(input.message);
    }

    const entry = await this.repository.create({
      userId,
      date,
      ...(await this.buildEntryValues(userId, input)),
    });

    if (!entry) {
      throw buildNotFound('Dish not found');
    }

    return entry;
  }

  async update(
    userId: string,
    id: string,
    dto: UpdateDiaryEntryDto,
  ): Promise<DiaryEntryResponseDto> {
    const entry = await this.repository.findOneByUserIdAndId(userId, id);

    if (!entry) {
      throw buildNotFound('Diary entry not found');
    }

    const { measure, caloriesPerMeasure } = entry;
    const change =
      measure === null || caloriesPerMeasure === null
        ? buildFoodChange(dto)
        : buildDishChange(measure, caloriesPerMeasure, dto);
    const changedEntry = await this.repository.update(userId, id, change);

    if (!changedEntry) {
      throw buildNotFound('Diary entry not found');
    }

    return changedEntry;
  }

  async delete(userId: string, id: string): Promise<void> {
    const isDeleted = await this.repository.delete(userId, id);

    if (!isDeleted) {
      throw buildNotFound('Diary entry not found');
    }
  }

  async setDailyLimit(
    userId: string,
    { calories }: SetDailyLimitDto,
  ): Promise<DailyLimitResponseDto> {
    return this.repository.saveDailyLimit(userId, { calories, startDate: this.getToday() });
  }

  private getToday(): string {
    return getDateInTimeZone({ now: new Date(), timeZone: this.env.APP_TIME_ZONE });
  }

  private async readDay({ userId, date, today }: ReadDayInput): Promise<DiaryDayResponseDto> {
    const [entryList, dailyLimit] = await Promise.all([
      this.repository.findAllByUserIdAndDate(userId, date),
      this.repository.findDailyLimitByUserIdAndDate(userId, date),
    ]);

    return {
      date,
      isToday: date === today,
      entryList,
      calories: entryList.reduce((total, { calories }) => total + calories, 0),
      dailyLimit,
    };
  }

  private async buildEntryValues(
    userId: string,
    input: DishEntryInput | FoodEntryInput,
  ): Promise<Omit<CreateEntryInput, 'userId' | 'date'>> {
    if (input.kind === 'food') {
      return { name: normalizeName(input.name), calories: input.calories, dishValues: null };
    }

    const { dishId, quantity } = input;
    const { name, measure, calories } = await this.dishesService.findOne(userId, dishId);
    checkQuantity(measure, quantity);

    return {
      name,
      calories: calculateEntryCalories({ measure, caloriesPerMeasure: calories, quantity }),
      dishValues: { dishId, measure, caloriesPerMeasure: calories, quantity },
    };
  }
}
