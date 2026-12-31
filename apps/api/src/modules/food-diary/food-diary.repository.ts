import type { SQL } from 'drizzle-orm';

import { Inject, Injectable } from '@nestjs/common';
import { and, asc, between, desc, eq, lte } from 'drizzle-orm';

import type { DishMeasure } from '@supertool/config/src/api-limits/dish';
import { getInclusiveDaySpan } from '@supertool/core/src/primitives/date/calendar-date';

import type { Database } from '../../database/database.types';
import type { DailyLimitResponseDto } from './dtos/daily-limit-response.dto';
import type { DiaryEntryResponseDto } from './dtos/diary-entry-response.dto';

import { checkIsDishLinkRefused } from '../../database/check-is-dish-link-refused';
import { DRIZZLE } from '../../database/database.constants';
import { generateId } from '../../database/generate-id';
import { dailyCalorieLimits } from '../../database/schemas/daily-calorie-limits';
import { diaryEntries } from '../../database/schemas/diary-entries';

export interface DishValues {
  dishId: string;
  measure: DishMeasure;
  caloriesPerMeasure: number;
  quantity: number;
}

export interface CreateEntryInput {
  userId: string;
  date: string;
  name: string | null;
  calories: number;
  dishValues: DishValues | null;
}

export interface DayRange {
  dateFrom: string;
  dateTo: string;
}

export interface EntryChange {
  quantity?: number | undefined;
  calories?: number | undefined;
  name?: string | null | undefined;
}

const LIMIT_COLUMNS = {
  calories: dailyCalorieLimits.calories,
  startDate: dailyCalorieLimits.startDate,
};

type EntryRow = typeof diaryEntries.$inferSelect;

const mapRowToResponse = ({
  userId: _userId,
  quantity,
  createdAt,
  updatedAt,
  ...row
}: EntryRow): DiaryEntryResponseDto => ({
  ...row,
  quantity: quantity === null ? null : Number(quantity),
  createdAt: createdAt.toISOString(),
  updatedAt: updatedAt.toISOString(),
});

const buildOwnEntryCondition = (userId: string, id: string): SQL | undefined =>
  and(eq(diaryEntries.userId, userId), eq(diaryEntries.id, id));

@Injectable()
export class FoodDiaryRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async findAllByUserIdAndDateRange(
    userId: string,
    { dateFrom, dateTo }: DayRange,
  ): Promise<DiaryEntryResponseDto[]> {
    const rowList = await this.db
      .select()
      .from(diaryEntries)
      .where(and(eq(diaryEntries.userId, userId), between(diaryEntries.date, dateFrom, dateTo)))
      .orderBy(asc(diaryEntries.createdAt), asc(diaryEntries.id));

    return rowList.map(mapRowToResponse);
  }

  async findOneByUserIdAndId(userId: string, id: string): Promise<DiaryEntryResponseDto | null> {
    const [row] = await this.db
      .select()
      .from(diaryEntries)
      .where(buildOwnEntryCondition(userId, id));

    return row ? mapRowToResponse(row) : null;
  }

  async create({ dishValues, ...values }: CreateEntryInput): Promise<DiaryEntryResponseDto | null> {
    try {
      const [row] = await this.db
        .insert(diaryEntries)
        .values({
          id: generateId(),
          ...values,
          ...(dishValues && { ...dishValues, quantity: String(dishValues.quantity) }),
        })
        .returning();

      if (!row) {
        throw new Error('The created diary entry was not returned');
      }

      return mapRowToResponse(row);
    } catch (error) {
      if (checkIsDishLinkRefused(error)) {
        return null;
      }

      throw error;
    }
  }

  async update(
    userId: string,
    id: string,
    { quantity, calories, name }: EntryChange,
  ): Promise<DiaryEntryResponseDto | null> {
    const [row] = await this.db
      .update(diaryEntries)
      .set({
        updatedAt: new Date(),
        ...(quantity !== undefined && { quantity: String(quantity) }),
        ...(calories !== undefined && { calories }),
        ...(name !== undefined && { name }),
      })
      .where(buildOwnEntryCondition(userId, id))
      .returning();

    return row ? mapRowToResponse(row) : null;
  }

  async delete(userId: string, id: string): Promise<boolean> {
    const deletedList = await this.db
      .delete(diaryEntries)
      .where(buildOwnEntryCondition(userId, id))
      .returning({ id: diaryEntries.id });

    return deletedList.length > 0;
  }

  async findDailyLimitsByUserIdAndDateRange(
    userId: string,
    { dateFrom, dateTo }: DayRange,
  ): Promise<DailyLimitResponseDto[]> {
    return this.db
      .select(LIMIT_COLUMNS)
      .from(dailyCalorieLimits)
      .where(and(eq(dailyCalorieLimits.userId, userId), lte(dailyCalorieLimits.startDate, dateTo)))
      .orderBy(desc(dailyCalorieLimits.startDate))
      .limit(getInclusiveDaySpan(dateFrom, dateTo));
  }

  async saveDailyLimit(
    userId: string,
    { calories, startDate }: DailyLimitResponseDto,
  ): Promise<DailyLimitResponseDto> {
    const [row] = await this.db
      .insert(dailyCalorieLimits)
      .values({ id: generateId(), userId, startDate, calories })
      .onConflictDoUpdate({
        target: [dailyCalorieLimits.userId, dailyCalorieLimits.startDate],
        set: { calories, updatedAt: new Date() },
      })
      .returning(LIMIT_COLUMNS);

    if (!row) {
      throw new Error('The saved daily limit was not returned');
    }

    return row;
  }
}
