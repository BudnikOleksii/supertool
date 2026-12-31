import { ApiProperty } from '@nestjs/swagger';

import { DISH_MEASURE_LIST } from '@supertool/config/src/api-limits/dish';
import type { DishMeasure } from '@supertool/config/src/api-limits/dish';

import { OPENAPI_ENUM_NAME } from '../../../shared/constants/openapi-enum-name';

export class DiaryEntryResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ example: '2027-01-15' })
  date!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'null for one-off food and after the deletion of the dish',
  })
  dishId!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'The name of the dish at the time of the recording, or null for food without one',
  })
  name!: string | null;

  @ApiProperty({
    enum: DISH_MEASURE_LIST,
    enumName: OPENAPI_ENUM_NAME.dishMeasure,
    nullable: true,
    description: 'null for one-off food only',
  })
  measure!: DishMeasure | null;

  @ApiProperty({ type: 'integer', nullable: true, description: 'null for one-off food only' })
  caloriesPerMeasure!: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Portions or grams; null for one-off food only',
  })
  quantity!: number | null;

  @ApiProperty({ type: 'integer', description: 'The calories of the whole entry' })
  calories!: number;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;
}
