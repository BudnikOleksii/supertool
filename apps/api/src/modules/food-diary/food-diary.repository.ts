import type { SQL } from 'drizzle-orm';

import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq } from 'drizzle-orm';

import type { DishMeasure } from '@supertool/config/src/api-limits/dish';

import type { Database } from '../../database/database.types';
import type { DiaryEntryResponseDto } from './dtos/diary-entry-response.dto';

import { checkIsDishLinkRefused } from '../../database/check-is-dish-link-refused';
import { DRIZZLE } from '../../database/database.constants';
import { generateId } from '../../database/generate-id';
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

export interface EntryChange {
  quantity?: number | undefined;
  calories?: number | undefined;
  name?: string | null | undefined;
}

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

  async findAllByUserIdAndDate(userId: string, date: string): Promise<DiaryEntryResponseDto[]> {
    const rowList = await this.db
      .select()
      .from(diaryEntries)
      .where(and(eq(diaryEntries.userId, userId), eq(diaryEntries.date, date)))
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
}
