import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

import {
  DISH_MAX_CALORIES,
  DISH_MEASURE_LIST,
  DISH_MIN_CALORIES,
} from '@supertool/config/src/api-limits/dish';
import type { DishMeasure } from '@supertool/config/src/api-limits/dish';
import { NAME_MAX_LENGTH, NAME_MIN_LENGTH } from '@supertool/config/src/api-limits/validation';

import { OPENAPI_ENUM_NAME } from '../../../shared/constants/openapi-enum-name';
import { trimValue } from '../../../shared/transforms/trim-value';
import { IsNulFree } from '../../../shared/validators/is-nul-free.decorator';

export class CreateDishDto {
  @ApiProperty({ minLength: NAME_MIN_LENGTH, maxLength: NAME_MAX_LENGTH })
  @Transform(trimValue)
  @IsString()
  @MinLength(NAME_MIN_LENGTH)
  @MaxLength(NAME_MAX_LENGTH)
  @IsNulFree()
  name!: string;

  @ApiProperty({ enum: DISH_MEASURE_LIST, enumName: OPENAPI_ENUM_NAME.dishMeasure })
  @IsIn(DISH_MEASURE_LIST)
  measure!: DishMeasure;

  @ApiProperty({
    type: 'integer',
    minimum: DISH_MIN_CALORIES,
    maximum: DISH_MAX_CALORIES,
    description: 'The calories of one measure of the dish',
  })
  @IsInt()
  @Min(DISH_MIN_CALORIES)
  @Max(DISH_MAX_CALORIES)
  calories!: number;
}
