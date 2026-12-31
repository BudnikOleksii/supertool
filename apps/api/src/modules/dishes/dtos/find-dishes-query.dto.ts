import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

import { DISH_SEARCH_MAX_LENGTH } from '@supertool/config/src/api-limits/dish';

import { PaginationQueryDto } from '../../../shared/dtos/pagination-query.dto';
import { IsNulFree } from '../../../shared/validators/is-nul-free.decorator';

export class FindDishesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ maxLength: DISH_SEARCH_MAX_LENGTH })
  @IsOptional()
  @IsString()
  @MaxLength(DISH_SEARCH_MAX_LENGTH)
  @IsNulFree()
  search?: string;
}
