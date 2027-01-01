import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsObject,
  IsString,
  MaxLength,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

import {
  RECIPE_MAX_INGREDIENTS,
  RECIPE_MAX_STEPS,
  RECIPE_STEP_MAX_LENGTH,
  RECIPE_STEP_MIN_LENGTH,
} from '@supertool/config/src/api-limits/recipe';
import { NAME_MAX_LENGTH, NAME_MIN_LENGTH } from '@supertool/config/src/api-limits/validation';

import { trimValue } from '../../../shared/transforms/trim-value';
import { trimValueList } from '../../../shared/transforms/trim-value-list';
import { IsNulFree } from '../../../shared/validators/is-nul-free.decorator';
import { RecipeIngredientDto } from './recipe-ingredient.dto';
import { RecipeYieldDto } from './recipe-yield.dto';

export class UpdateRecipeDto {
  @ApiPropertyOptional({ minLength: NAME_MIN_LENGTH, maxLength: NAME_MAX_LENGTH })
  @Transform(trimValue)
  @ValidateIf((_dto, value) => value !== undefined)
  @IsString()
  @MinLength(NAME_MIN_LENGTH)
  @MaxLength(NAME_MAX_LENGTH)
  @IsNulFree()
  name?: string;

  @ApiPropertyOptional({
    type: [RecipeIngredientDto],
    maxItems: RECIPE_MAX_INGREDIENTS,
    description: 'In the order in which the recipe shows them',
  })
  @Type(() => RecipeIngredientDto)
  @ValidateIf((_dto, value) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(RECIPE_MAX_INGREDIENTS)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  ingredientList?: RecipeIngredientDto[];

  @ApiPropertyOptional({
    type: 'array',
    items: {
      type: 'string',
      minLength: RECIPE_STEP_MIN_LENGTH,
      maxLength: RECIPE_STEP_MAX_LENGTH,
    },
    maxItems: RECIPE_MAX_STEPS,
    description: 'The steps of cooking in their order',
  })
  @Transform(trimValueList)
  @ValidateIf((_dto, value) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(RECIPE_MAX_STEPS)
  @IsString({ each: true })
  @MinLength(RECIPE_STEP_MIN_LENGTH, { each: true })
  @MaxLength(RECIPE_STEP_MAX_LENGTH, { each: true })
  @IsNulFree({ each: true })
  stepList?: string[];

  @ApiPropertyOptional({
    type: RecipeYieldDto,
    nullable: true,
    description: 'null, or a new recipe without it, when nobody knows how much comes out',
  })
  @Type(() => RecipeYieldDto)
  @ValidateIf((_dto, value) => value !== undefined && value !== null)
  @IsObject()
  @ValidateNested()
  yield?: RecipeYieldDto | null;
}
