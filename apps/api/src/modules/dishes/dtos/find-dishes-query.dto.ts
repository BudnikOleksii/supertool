import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

import type { DishSortBy } from '@supertool/config/src/api-limits/dish';
import {
  DISH_SEARCH_MAX_LENGTH,
  DISH_SORT_BY,
  DISH_SORT_BY_LIST,
  DISH_USE_PERIOD_DAYS,
} from '@supertool/config/src/api-limits/dish';

import { OPENAPI_ENUM_NAME } from '../../../shared/constants/openapi-enum-name';
import { PaginationQueryDto } from '../../../shared/dtos/pagination-query.dto';
import { IsNulFree } from '../../../shared/validators/is-nul-free.decorator';

export class FindDishesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ maxLength: DISH_SEARCH_MAX_LENGTH })
  @IsOptional()
  @IsString()
  @MaxLength(DISH_SEARCH_MAX_LENGTH)
  @IsNulFree()
  search?: string;

  @ApiPropertyOptional({
    enum: DISH_SORT_BY_LIST,
    enumName: OPENAPI_ENUM_NAME.dishSortBy,
    default: DISH_SORT_BY.name,
    description: `By name, or first the dishes with the most diary entries dated today or in the ${DISH_USE_PERIOD_DAYS} days before it`,
  })
  @IsOptional()
  @IsIn(DISH_SORT_BY_LIST)
  sortBy?: DishSortBy;
}
