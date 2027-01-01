import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsNumber, Max, Min } from 'class-validator';

import {
  DIARY_MAX_PORTIONS,
  DIARY_MIN_PORTIONS,
  DIARY_PORTIONS_MAX_DECIMALS,
} from '@supertool/config/src/api-limits/food-diary';
import {
  RECIPE_QUANTITY_UNIT_LIST,
  RECIPE_YIELD_MAX_GRAMS,
} from '@supertool/config/src/api-limits/recipe';
import type { RecipeQuantityUnit } from '@supertool/config/src/api-limits/recipe';

import { OPENAPI_ENUM_NAME } from '../../../shared/constants/openapi-enum-name';

export class RecipeYieldDto {
  @ApiProperty({
    minimum: DIARY_MIN_PORTIONS,
    maximum: RECIPE_YIELD_MAX_GRAMS,
    description: `How much comes out: portions, at most ${DIARY_MAX_PORTIONS} with ${DIARY_PORTIONS_MAX_DECIMALS} decimals, or the cooked weight in whole grams`,
  })
  @IsNumber()
  @Min(DIARY_MIN_PORTIONS)
  @Max(RECIPE_YIELD_MAX_GRAMS)
  quantity!: number;

  @ApiProperty({
    enum: RECIPE_QUANTITY_UNIT_LIST,
    enumName: OPENAPI_ENUM_NAME.recipeQuantityUnit,
  })
  @IsIn(RECIPE_QUANTITY_UNIT_LIST)
  unit!: RecipeQuantityUnit;
}
