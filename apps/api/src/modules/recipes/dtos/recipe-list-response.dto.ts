import { ApiProperty } from '@nestjs/swagger';

import { DISH_MEASURE_LIST } from '@supertool/config/src/api-limits/dish';
import type { DishMeasure } from '@supertool/config/src/api-limits/dish';

import { OPENAPI_ENUM_NAME } from '../../../shared/constants/openapi-enum-name';
import { PaginationMetaDto } from '../../../shared/dtos/pagination-meta.dto';

export class RecipeSummaryResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({
    type: 'integer',
    nullable: true,
    description: 'Of one portion or of 100 g. null, like the measure, when they are not known',
  })
  calories!: number | null;

  @ApiProperty({
    enum: DISH_MEASURE_LIST,
    enumName: OPENAPI_ENUM_NAME.dishMeasure,
    nullable: true,
  })
  measure!: DishMeasure | null;
}

export class RecipeListResponseDto {
  @ApiProperty({ type: [RecipeSummaryResponseDto] })
  data!: RecipeSummaryResponseDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta!: PaginationMetaDto;
}
