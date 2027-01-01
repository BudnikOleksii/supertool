import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsNumber,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';

import {
  DIARY_MAX_GRAMS,
  DIARY_MAX_PORTIONS,
  DIARY_MIN_PORTIONS,
  DIARY_PORTIONS_MAX_DECIMALS,
} from '@supertool/config/src/api-limits/food-diary';
import { RECIPE_QUANTITY_UNIT_LIST } from '@supertool/config/src/api-limits/recipe';
import type { RecipeQuantityUnit } from '@supertool/config/src/api-limits/recipe';
import { NAME_MAX_LENGTH, NAME_MIN_LENGTH } from '@supertool/config/src/api-limits/validation';

import { OPENAPI_ENUM_NAME } from '../../../shared/constants/openapi-enum-name';
import { trimValue } from '../../../shared/transforms/trim-value';
import { IsNulFree } from '../../../shared/validators/is-nul-free.decorator';

export class RecipeIngredientDto {
  @ApiPropertyOptional({
    description:
      'The id of an ingredient that the recipe has already. It keeps the calories of a dish that is gone, as long as the name stays',
  })
  @ValidateIf((_dto, value) => value !== undefined)
  @IsString()
  @IsNulFree()
  id?: string;

  @ApiPropertyOptional({ description: 'A dish of the list, which gives the name and the calories' })
  @ValidateIf((_dto, value) => value !== undefined)
  @IsString()
  @IsNulFree()
  dishId?: string;

  @ApiPropertyOptional({
    minLength: NAME_MIN_LENGTH,
    maxLength: NAME_MAX_LENGTH,
    description: 'Needed without dishId',
  })
  @Transform(trimValue)
  @ValidateIf((_dto, value) => value !== undefined)
  @IsString()
  @MinLength(NAME_MIN_LENGTH)
  @MaxLength(NAME_MAX_LENGTH)
  @IsNulFree()
  name?: string;

  @ApiPropertyOptional({
    minimum: DIARY_MIN_PORTIONS,
    maximum: DIARY_MAX_GRAMS,
    description: `Together with unit: portions, at most ${DIARY_MAX_PORTIONS} with ${DIARY_PORTIONS_MAX_DECIMALS} decimals, or whole grams. Without both the recipe names no quantity, like salt to taste`,
  })
  @ValidateIf((_dto, value) => value !== undefined)
  @IsNumber()
  @Min(DIARY_MIN_PORTIONS)
  @Max(DIARY_MAX_GRAMS)
  quantity?: number;

  @ApiPropertyOptional({
    enum: RECIPE_QUANTITY_UNIT_LIST,
    enumName: OPENAPI_ENUM_NAME.recipeQuantityUnit,
  })
  @ValidateIf((_dto, value) => value !== undefined)
  @IsIn(RECIPE_QUANTITY_UNIT_LIST)
  unit?: RecipeQuantityUnit;
}
