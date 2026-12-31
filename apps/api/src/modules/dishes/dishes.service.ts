import { Inject, Injectable, NotFoundException } from '@nestjs/common';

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
import { DishesRepository } from './dishes.repository';

const buildNotFound = (): NotFoundException =>
  new NotFoundException({ code: ErrorCode.NotFound, message: 'Dish not found' });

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
    const dish = await this.repository.update(userId, id, dto);

    if (!dish) {
      throw buildNotFound();
    }

    return dish;
  }

  async delete(userId: string, id: string): Promise<void> {
    const isDeleted = await this.repository.delete(userId, id);

    if (!isDeleted) {
      throw buildNotFound();
    }
  }

  private getUsePeriod(): UsePeriod {
    const today = getDateInTimeZone({ now: new Date(), timeZone: this.env.APP_TIME_ZONE });

    return { dateFrom: addCalendarDays(today, -DISH_USE_PERIOD_DAYS), dateTo: today };
  }
}
