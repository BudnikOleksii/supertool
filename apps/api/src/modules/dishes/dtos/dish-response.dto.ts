import { ApiProperty } from '@nestjs/swagger';

import { DISH_MEASURE_LIST } from '@supertool/config/src/api-limits/dish';
import type { DishMeasure } from '@supertool/config/src/api-limits/dish';

import { OPENAPI_ENUM_NAME } from '../../../shared/constants/openapi-enum-name';

export class DishResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ enum: DISH_MEASURE_LIST, enumName: OPENAPI_ENUM_NAME.dishMeasure })
  measure!: DishMeasure;

  @ApiProperty({ type: 'integer', description: 'The calories of one measure of the dish' })
  calories!: number;

  @ApiProperty({
    type: 'string',
    nullable: true,
    description: 'The recipe that the dish belongs to',
  })
  recipeId!: string | null;

  @ApiProperty({
    description: 'Whether the calories come from that recipe, so they cannot be changed here',
  })
  areCaloriesFromRecipe!: boolean;

  @ApiProperty({
    description: 'Whether it is an ingredient of a recipe, so it cannot get a recipe of its own',
  })
  isIngredient!: boolean;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;
}
