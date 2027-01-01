import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';

import type { DishMeasure } from '@supertool/config/src/api-limits/dish';
import { DIARY_MIN_DATE } from '@supertool/config/src/api-limits/food-diary';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { calculateEntryCalories } from '@supertool/core/src/primitives/calories/calculate-entry-calories';
import { addCalendarDays } from '@supertool/core/src/primitives/date/add-calendar-days';
import { checkIsCalendarDate } from '@supertool/core/src/primitives/date/calendar-date';

import type { Env } from '../../app/env.schema';
import type { DiaryRecords } from './build-day';
import type { CreateDiaryEntryDto } from './dtos/create-diary-entry.dto';
import type { DailyLimitResponseDto } from './dtos/daily-limit-response.dto';
import type { DiaryDayResponseDto } from './dtos/diary-day-response.dto';
import type { DiaryEntryResponseDto } from './dtos/diary-entry-response.dto';
import type { DiaryWeekResponseDto } from './dtos/diary-week-response.dto';
import type { SetDailyLimitDto } from './dtos/set-daily-limit.dto';
import type { UpdateDiaryEntryDto } from './dtos/update-diary-entry.dto';
import type { CreateEntryInput, DayRange, EntryChange } from './food-diary.repository';
import type { DishEntryInput, FoodEntryInput } from './parse-entry-input';

import { ENV } from '../../app/env.schema';
import { getDateInTimeZone } from '../../shared/dates/get-date-in-time-zone';
import { getWeekStartDate } from '../../shared/dates/get-week-start-date';
import { findQuantityProblem } from '../../shared/quantities/find-quantity-problem';
import { DishesService } from '../dishes/dishes.service';
import { buildDay, buildWeekDay } from './build-day';
import { FoodDiaryRepository } from './food-diary.repository';
import { parseEntryInput } from './parse-entry-input';

const DAYS_PER_WEEK = 7;
const WEEK_DAY_OFFSET_LIST = [...Array(DAYS_PER_WEEK).keys()];
const DAYS_FROM_MONDAY_TO_SUNDAY = 6;

interface ReadWeekInput {
  userId: string;
  startDate: string;
  today: string;
}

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

const getWeekEndDate = (startDate: string): string =>
  addCalendarDays(startDate, DAYS_FROM_MONDAY_TO_SUNDAY);

const parseWeekStartDate = (date: string, today: string): string => {
  const startDate = checkIsCalendarDate(date) ? getWeekStartDate(date) : null;

  if (startDate === null || startDate > today || getWeekEndDate(startDate) < DIARY_MIN_DATE) {
    throw buildRefusal(`date must be in a week from ${DIARY_MIN_DATE} to today`);
  }

  return startDate;
};

const checkQuantity = (measure: DishMeasure, quantity: number): void => {
  const problem = findQuantityProblem({ measure, quantity });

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

  async findCurrentWeek(userId: string): Promise<DiaryWeekResponseDto> {
    const today = this.getToday();

    return this.readWeek({ userId, startDate: getWeekStartDate(today), today });
  }

  async findWeek(userId: string, date: string): Promise<DiaryWeekResponseDto> {
    const today = this.getToday();

    return this.readWeek({ userId, startDate: parseWeekStartDate(date, today), today });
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
    return buildDay({
      date,
      today,
      ...(await this.readRecords(userId, { dateFrom: date, dateTo: date })),
    });
  }

  private async readWeek({
    userId,
    startDate,
    today,
  }: ReadWeekInput): Promise<DiaryWeekResponseDto> {
    const records = await this.readRecords(userId, {
      dateFrom: startDate,
      dateTo: getWeekEndDate(startDate),
    });

    return {
      todayDate: today,
      dayList: WEEK_DAY_OFFSET_LIST.map((offset) =>
        buildWeekDay({ date: addCalendarDays(startDate, offset), today, ...records }),
      ),
    };
  }

  private async readRecords(userId: string, range: DayRange): Promise<DiaryRecords> {
    const [entryList, newestFirstLimitList] = await Promise.all([
      this.repository.findAllByUserIdAndDateRange(userId, range),
      this.repository.findDailyLimitsByUserIdAndDateRange(userId, range),
    ]);

    return { entryList, newestFirstLimitList };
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
