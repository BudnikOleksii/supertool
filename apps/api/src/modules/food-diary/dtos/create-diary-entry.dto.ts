import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsNumber, IsString, Max, MaxLength, Min, ValidateIf } from 'class-validator';

import {
  DIARY_FOOD_MAX_CALORIES,
  DIARY_FOOD_MIN_CALORIES,
  DIARY_MAX_GRAMS,
  DIARY_MAX_PORTIONS,
  DIARY_MIN_DATE,
  DIARY_MIN_PORTIONS,
  DIARY_PORTIONS_MAX_DECIMALS,
} from '@supertool/config/src/api-limits/food-diary';
import { NAME_MAX_LENGTH } from '@supertool/config/src/api-limits/validation';

import { trimValue } from '../../../shared/transforms/trim-value';
import { IsCalendarDate } from '../../../shared/validators/is-calendar-date.decorator';
import { IsNulFree } from '../../../shared/validators/is-nul-free.decorator';

export class CreateDiaryEntryDto {
  @ApiProperty({ example: '2027-01-15', description: `From ${DIARY_MIN_DATE} to today` })
  @IsCalendarDate()
  date!: string;

  @ApiPropertyOptional({ description: 'Together with quantity, and without calories and name' })
  @ValidateIf((_dto, value) => value !== undefined)
  @IsString()
  @IsNulFree()
  dishId?: string;

  @ApiPropertyOptional({
    minimum: DIARY_MIN_PORTIONS,
    maximum: DIARY_MAX_GRAMS,
    description: `Portions, at most ${DIARY_MAX_PORTIONS} with ${DIARY_PORTIONS_MAX_DECIMALS} decimals, or whole grams, as the measure of the dish says`,
  })
  @ValidateIf((_dto, value) => value !== undefined)
  @IsNumber()
  @Min(DIARY_MIN_PORTIONS)
  @Max(DIARY_MAX_GRAMS)
  quantity?: number;

  @ApiPropertyOptional({
    type: 'integer',
    minimum: DIARY_FOOD_MIN_CALORIES,
    maximum: DIARY_FOOD_MAX_CALORIES,
    description: 'The calories of one-off food',
  })
  @ValidateIf((_dto, value) => value !== undefined)
  @IsInt()
  @Min(DIARY_FOOD_MIN_CALORIES)
  @Max(DIARY_FOOD_MAX_CALORIES)
  calories?: number;

  @ApiPropertyOptional({
    maxLength: NAME_MAX_LENGTH,
    description: 'The name of one-off food; an empty one means no name',
  })
  @Transform(trimValue)
  @ValidateIf((_dto, value) => value !== undefined)
  @IsString()
  @MaxLength(NAME_MAX_LENGTH)
  @IsNulFree()
  name?: string;
}
