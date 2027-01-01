import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

import { RECIPE_SEARCH_MAX_LENGTH } from '@supertool/config/src/api-limits/recipe';

import { PaginationQueryDto } from '../../../shared/dtos/pagination-query.dto';
import { IsNulFree } from '../../../shared/validators/is-nul-free.decorator';

export class FindRecipesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ maxLength: RECIPE_SEARCH_MAX_LENGTH })
  @IsOptional()
  @IsString()
  @MaxLength(RECIPE_SEARCH_MAX_LENGTH)
  @IsNulFree()
  search?: string;
}
