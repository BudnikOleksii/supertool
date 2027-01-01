import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsObject,
  IsString,
  MaxLength,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

import { NAME_MAX_LENGTH, NAME_MIN_LENGTH } from '@supertool/config/src/api-limits/validation';

import type { TransactionType } from '../../../database/schemas/enums';

import { TRANSACTION_TYPE_LIST, transactionTypeEnum } from '../../../database/schemas/enums';
import { OPENAPI_ENUM_NAME } from '../../../shared/constants/openapi-enum-name';
import { trimValue } from '../../../shared/transforms/trim-value';
import { IsNulFree } from '../../../shared/validators/is-nul-free.decorator';
import { MonthlyLimitDto } from './monthly-limit.dto';

export class CreateCategoryDto {
  @ApiProperty({ type: String, minLength: NAME_MIN_LENGTH, maxLength: NAME_MAX_LENGTH })
  @Transform(trimValue)
  @IsString()
  @MinLength(NAME_MIN_LENGTH)
  @MaxLength(NAME_MAX_LENGTH)
  @IsNulFree()
  name!: string;

  @ApiProperty({
    enum: transactionTypeEnum.enumValues,
    enumName: OPENAPI_ENUM_NAME.transactionType,
  })
  @IsIn(TRANSACTION_TYPE_LIST)
  type!: TransactionType;

  @ApiPropertyOptional({ type: String })
  @ValidateIf((_dto, value) => value !== undefined)
  @IsString()
  @IsNulFree()
  parentId?: string;

  @ApiPropertyOptional({
    type: MonthlyLimitDto,
    description:
      'Only for a main expense category, in the default currency of the user; a category without a limit leaves it out',
  })
  @Type(() => MonthlyLimitDto)
  @ValidateIf((_dto, value) => value !== undefined)
  @IsObject()
  @ValidateNested()
  monthlyLimit?: MonthlyLimitDto;
}
