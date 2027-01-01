import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

import { NAME_MAX_LENGTH, NAME_MIN_LENGTH } from '@supertool/config/src/api-limits/validation';

import { trimValue } from '../../../shared/transforms/trim-value';
import { IsNulFree } from '../../../shared/validators/is-nul-free.decorator';
import { MonthlyLimitDto } from './monthly-limit.dto';

export class UpdateCategoryDto {
  @ApiPropertyOptional({ type: String, minLength: NAME_MIN_LENGTH, maxLength: NAME_MAX_LENGTH })
  @ValidateIf((_dto, value) => value !== undefined)
  @Transform(trimValue)
  @IsString()
  @MinLength(NAME_MIN_LENGTH)
  @MaxLength(NAME_MAX_LENGTH)
  @IsNulFree()
  name?: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  @IsNulFree()
  parentId?: string | null;

  @ApiPropertyOptional({
    type: MonthlyLimitDto,
    nullable: true,
    description:
      'null removes the stored limit; without the field it stays, unless the category gets a parent',
  })
  @Type(() => MonthlyLimitDto)
  @ValidateIf((_dto, value) => value !== undefined && value !== null)
  @IsObject()
  @ValidateNested()
  monthlyLimit?: MonthlyLimitDto | null;
}
