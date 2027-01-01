import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';

import { DISH_SORT_BY, DISH_USE_PERIOD_DAYS } from '@supertool/config/src/api-limits/dish';
import { DEFAULT_PAGE_SIZE, FIRST_PAGE } from '@supertool/config/src/api-limits/pagination';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { addCalendarDays } from '@supertool/core/src/primitives/date/add-calendar-days';

import type { Env } from '../../app/env.schema';
import type { UsePeriod } from './dishes.repository';
import type { CreateDishDto } from './dtos/create-dish.dto';
import type { DishListResponseDto } from './dtos/dish-list-response.dto';
import type { DishResponseDto } from './dtos/dish-response.dto';
import type { FindDishesQueryDto } from './dtos/find-dishes-query.dto';
import type { UpdateDishDto } from './dtos/update-dish.dto';

import { ENV } from '../../app/env.schema';
import { getDateInTimeZone } from '../../shared/dates/get-date-in-time-zone';
import { followDishChange } from '../../shared/recipe-calories/sync-recipe-calories';
import { DishesRepository } from './dishes.repository';

const buildNotFound = (): NotFoundException =>
  new NotFoundException({ code: ErrorCode.NotFound, message: 'Dish not found' });

const buildConflict = (message: string): ConflictException =>
  new ConflictException({ code: ErrorCode.Conflict, message });

const checkChangesCalories = (
  dish: DishResponseDto,
  { measure = dish.measure, calories = dish.calories }: UpdateDishDto,
): boolean => measure !== dish.measure || calories !== dish.calories;

@Injectable()
export class DishesService {
  constructor(
    @Inject(DishesRepository) private readonly repository: DishesRepository,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async findAll(userId: string, query: FindDishesQueryDto): Promise<DishListResponseDto> {
    const page = query.page ?? FIRST_PAGE;
    const limit = query.limit ?? DEFAULT_PAGE_SIZE;
    const { data, total } = await this.repository.findAllByUserId({
      userId,
      page,
      limit,
      search: query.search,
      usePeriod: query.sortBy === DISH_SORT_BY.mostRecorded ? this.getUsePeriod() : null,
    });

    return { data, meta: { page, limit, total } };
  }

  async findOne(userId: string, id: string): Promise<DishResponseDto> {
    const dish = await this.repository.findOneByUserIdAndId(userId, id);

    if (!dish) {
      throw buildNotFound();
    }

    return dish;
  }

  async create(userId: string, dto: CreateDishDto): Promise<DishResponseDto> {
    return this.repository.create(userId, dto);
  }

  async update(userId: string, id: string, dto: UpdateDishDto): Promise<DishResponseDto> {
    return this.repository.runInTransaction(async (repository, links) => {
      await links.lockPerson(userId);
      const dish = await repository.findOneByUserIdAndId(userId, id);

      if (!dish) {
        throw buildNotFound();
      }

      if (dish.areCaloriesFromRecipe && checkChangesCalories(dish, dto)) {
        throw buildConflict('The calories and the measure of this dish come from its recipe');
      }

      const changed = await repository.update(userId, id, dto);
      await followDishChange(links, dish, changed);

      return changed;
    });
  }

  async delete(userId: string, id: string): Promise<void> {
    await this.repository.runInTransaction(async (repository, links) => {
      await links.lockPerson(userId);
      const dish = await repository.findOneByUserIdAndId(userId, id);

      if (!dish) {
        throw buildNotFound();
      }

      if (dish.recipeId !== null) {
        throw buildConflict('This dish belongs to a recipe, which has to be deleted first');
      }

      await repository.delete(userId, id);
    });
  }

  private getUsePeriod(): UsePeriod {
    const today = getDateInTimeZone({ now: new Date(), timeZone: this.env.APP_TIME_ZONE });

    return { dateFrom: addCalendarDays(today, -DISH_USE_PERIOD_DAYS), dateTo: today };
  }
}
