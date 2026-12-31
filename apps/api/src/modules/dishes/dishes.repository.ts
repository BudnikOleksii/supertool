import type { SQL } from 'drizzle-orm';

import { Inject, Injectable } from '@nestjs/common';
import { and, between, count, eq, max, sql } from 'drizzle-orm';

import { FIRST_PAGE } from '@supertool/config/src/api-limits/pagination';

import type { Database } from '../../database/database.types';
import type { CreateDishDto } from './dtos/create-dish.dto';
import type { DishResponseDto } from './dtos/dish-response.dto';
import type { UpdateDishDto } from './dtos/update-dish.dto';

import { buildSearchCondition } from '../../database/build-search-condition';
import { DRIZZLE } from '../../database/database.constants';
import { generateId } from '../../database/generate-id';
import { diaryEntries } from '../../database/schemas/diary-entries';
import { dishes } from '../../database/schemas/dishes';

export interface UsePeriod {
  dateFrom: string;
  dateTo: string;
}

interface FindAllByUserIdInput {
  userId: string;
  page: number;
  limit: number;
  search?: string | undefined;
  usePeriod: UsePeriod | null;
}

interface FindAllByUserIdResult {
  data: DishResponseDto[];
  total: number;
}

const DISH_COLUMNS = {
  id: dishes.id,
  name: dishes.name,
  measure: dishes.measure,
  calories: dishes.calories,
  createdAt: dishes.createdAt,
  updatedAt: dishes.updatedAt,
};

interface DishRow extends Omit<DishResponseDto, 'createdAt' | 'updatedAt'> {
  createdAt: Date;
  updatedAt: Date;
}

const NAME_IN_ALPHABETICAL_ORDER = sql`lower(${dishes.name}) collate "uk-x-icu"`;

const mapRowToResponse = (row: DishRow): DishResponseDto => ({
  ...row,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});

const buildOwnDishCondition = (userId: string, id: string): SQL | undefined =>
  and(eq(dishes.userId, userId), eq(dishes.id, id));

@Injectable()
export class DishesRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async findAllByUserId({
    userId,
    page,
    limit,
    search,
    usePeriod,
  }: FindAllByUserIdInput): Promise<FindAllByUserIdResult> {
    const condition = and(eq(dishes.userId, userId), buildSearchCondition(dishes.name, search));
    const use = this.prepareUseQuery(userId, usePeriod);
    const [rowList, totalList] = await Promise.all([
      this.db
        .select(DISH_COLUMNS)
        .from(dishes)
        .leftJoin(use, eq(use.dishId, dishes.id))
        .where(condition)
        .orderBy(
          sql`${use.entryCount} desc nulls last`,
          sql`${use.latestDate} desc nulls last`,
          sql`${use.latestCreatedAt} desc nulls last`,
          NAME_IN_ALPHABETICAL_ORDER,
          dishes.id,
        )
        .limit(limit)
        .offset((page - FIRST_PAGE) * limit),
      this.db.select({ total: count() }).from(dishes).where(condition),
    ]);

    return { data: rowList.map(mapRowToResponse), total: totalList[0]?.total ?? 0 };
  }

  async findOneByUserIdAndId(userId: string, id: string): Promise<DishResponseDto | null> {
    const [row] = await this.db
      .select(DISH_COLUMNS)
      .from(dishes)
      .where(buildOwnDishCondition(userId, id));

    return row ? mapRowToResponse(row) : null;
  }

  async create(
    userId: string,
    { name, measure, calories }: CreateDishDto,
  ): Promise<DishResponseDto> {
    const [row] = await this.db
      .insert(dishes)
      .values({ id: generateId(), userId, name, measure, calories })
      .returning(DISH_COLUMNS);

    if (!row) {
      throw new Error('The created dish was not returned');
    }

    return mapRowToResponse(row);
  }

  async update(
    userId: string,
    id: string,
    { name, measure, calories }: UpdateDishDto,
  ): Promise<DishResponseDto | null> {
    const [row] = await this.db
      .update(dishes)
      .set({
        updatedAt: new Date(),
        ...(name !== undefined && { name }),
        ...(measure !== undefined && { measure }),
        ...(calories !== undefined && { calories }),
      })
      .where(buildOwnDishCondition(userId, id))
      .returning(DISH_COLUMNS);

    return row ? mapRowToResponse(row) : null;
  }

  async delete(userId: string, id: string): Promise<boolean> {
    const deletedList = await this.db
      .delete(dishes)
      .where(buildOwnDishCondition(userId, id))
      .returning({ id: dishes.id });

    return deletedList.length > 0;
  }

  private prepareUseQuery(userId: string, usePeriod: UsePeriod | null) {
    return this.db
      .select({
        dishId: diaryEntries.dishId,
        entryCount: count().as('entry_count'),
        latestDate: max(diaryEntries.date).as('latest_date'),
        latestCreatedAt: max(diaryEntries.createdAt).as('latest_created_at'),
      })
      .from(diaryEntries)
      .where(
        usePeriod === null
          ? sql`false`
          : and(
              eq(diaryEntries.userId, userId),
              between(diaryEntries.date, usePeriod.dateFrom, usePeriod.dateTo),
            ),
      )
      .groupBy(diaryEntries.dishId)
      .as('dish_use');
  }
}
