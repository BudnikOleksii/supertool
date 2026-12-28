import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsString, MaxLength, MinLength, ValidateIf } from 'class-validator';

import { NAME_MAX_LENGTH, NAME_MIN_LENGTH } from '@supertool/config/src/api-limits/validation';

import type { TransactionType } from '../../../database/schemas/enums';

import { TRANSACTION_TYPE_LIST, transactionTypeEnum } from '../../../database/schemas/enums';
import { OPENAPI_ENUM_NAME } from '../../../shared/constants/openapi-enum-name';
import { trimValue } from '../../../shared/transforms/trim-value';
import { IsNulFree } from '../../../shared/validators/is-nul-free.decorator';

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
}
