import { ApiProperty } from '@nestjs/swagger';

import { RECIPE_QUANTITY_UNIT_LIST } from '@supertool/config/src/api-limits/recipe';
import type { RecipeQuantityUnit } from '@supertool/config/src/api-limits/recipe';

import { OPENAPI_ENUM_NAME } from '../../../shared/constants/openapi-enum-name';

export class RecipeIngredientResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({
    type: 'number',
    nullable: true,
    description: 'null, like the unit, when the recipe names no quantity',
  })
  quantity!: number | null;

  @ApiProperty({
    enum: RECIPE_QUANTITY_UNIT_LIST,
    enumName: OPENAPI_ENUM_NAME.recipeQuantityUnit,
    nullable: true,
  })
  unit!: RecipeQuantityUnit | null;
}

export class RecipeResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ type: [RecipeIngredientResponseDto] })
  ingredientList!: RecipeIngredientResponseDto[];

  @ApiProperty({ type: [String], description: 'The steps of cooking in their order' })
  stepList!: string[];

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;
}
