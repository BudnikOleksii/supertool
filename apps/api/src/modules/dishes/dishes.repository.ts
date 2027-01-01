import type { SQL } from 'drizzle-orm';

import { Inject, Injectable } from '@nestjs/common';
import { and, between, count, eq, max, sql } from 'drizzle-orm';

import { FIRST_PAGE } from '@supertool/config/src/api-limits/pagination';

import type { DatabaseExecutor } from '../../database/database.types';
import type { CreateDishDto } from './dtos/create-dish.dto';
import type { DishResponseDto } from './dtos/dish-response.dto';
import type { UpdateDishDto } from './dtos/update-dish.dto';

import { buildSearchCondition } from '../../database/build-search-condition';
import { DRIZZLE } from '../../database/database.constants';
import { generateId } from '../../database/generate-id';
import { diaryEntries } from '../../database/schemas/diary-entries';
import { dishes } from '../../database/schemas/dishes';
import { recipes } from '../../database/schemas/recipes';
import {
  IS_INGREDIENT_COLUMN,
  RecipeCaloriesRepository,
} from '../../shared/recipe-calories/recipe-calories.repository';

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
  recipeId: recipes.id,
  recipeCalories: recipes.calories,
  isIngredient: IS_INGREDIENT_COLUMN,
  createdAt: dishes.createdAt,
  updatedAt: dishes.updatedAt,
};

interface DishRow extends Omit<
  DishResponseDto,
  'areCaloriesFromRecipe' | 'createdAt' | 'updatedAt'
> {
  recipeCalories: number | null;
  createdAt: Date;
  updatedAt: Date;
}

const NAME_IN_ALPHABETICAL_ORDER = sql`lower(${dishes.name}) collate "uk-x-icu"`;

const mapRowToResponse = ({
  recipeCalories,
  createdAt,
  updatedAt,
  ...dish
}: DishRow): DishResponseDto => ({
  ...dish,
  areCaloriesFromRecipe: recipeCalories !== null,
  createdAt: createdAt.toISOString(),
  updatedAt: updatedAt.toISOString(),
});

const buildOwnDishCondition = (userId: string, id: string): SQL | undefined =>
  and(eq(dishes.userId, userId), eq(dishes.id, id));

@Injectable()
export class DishesRepository {
  constructor(@Inject(DRIZZLE) private readonly db: DatabaseExecutor) {}

  async runInTransaction<T>(
    callback: (repository: DishesRepository, links: RecipeCaloriesRepository) => Promise<T>,
  ): Promise<T> {
    return this.db.transaction(async (tx) =>
      callback(new DishesRepository(tx), new RecipeCaloriesRepository(tx)),
    );
  }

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
        .leftJoin(recipes, eq(recipes.dishId, dishes.id))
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
      .leftJoin(recipes, eq(recipes.dishId, dishes.id))
      .where(buildOwnDishCondition(userId, id));

    return row ? mapRowToResponse(row) : null;
  }

  async create(
    userId: string,
    { name, measure, calories }: CreateDishDto,
  ): Promise<DishResponseDto> {
    const id = generateId();
    await this.db.insert(dishes).values({ id, userId, name, measure, calories });

    return this.readWritten(userId, id);
  }

  async update(
    userId: string,
    id: string,
    { name, measure, calories }: UpdateDishDto,
  ): Promise<DishResponseDto> {
    await this.db
      .update(dishes)
      .set({
        updatedAt: new Date(),
        ...(name !== undefined && { name }),
        ...(measure !== undefined && { measure }),
        ...(calories !== undefined && { calories }),
      })
      .where(buildOwnDishCondition(userId, id));

    return this.readWritten(userId, id);
  }

  async delete(userId: string, id: string): Promise<void> {
    await this.db.delete(dishes).where(buildOwnDishCondition(userId, id));
  }

  private async readWritten(userId: string, id: string): Promise<DishResponseDto> {
    const dish = await this.findOneByUserIdAndId(userId, id);

    if (!dish) {
      throw new Error('The written dish was not found');
    }

    return dish;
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
