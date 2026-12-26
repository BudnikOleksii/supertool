import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsString, Matches, ValidateIf } from 'class-validator';

import { CURRENCY_CODE_LIST } from '@supertool/config/src/api-limits/currency';
import { POSITIVE_AMOUNT_PATTERN } from '@supertool/config/src/api-limits/transaction-validation';
import { CALENDAR_DATE_PATTERN } from '@supertool/core/src/primitives/date/calendar-date';

import type { TransactionType } from '../../../database/schemas/enums';

import { TRANSACTION_TYPE_LIST, transactionTypeEnum } from '../../../database/schemas/enums';
import { OPENAPI_ENUM_NAME } from '../../../shared/constants/openapi-enum-name';
import { IsCalendarDate } from '../../../shared/validators/is-calendar-date.decorator';
import { IsNulFree } from '../../../shared/validators/is-nul-free.decorator';

export class UpdateTransactionDto {
  @ApiProperty({
    enum: transactionTypeEnum.enumValues,
    enumName: OPENAPI_ENUM_NAME.transactionType,
  })
  @IsIn(TRANSACTION_TYPE_LIST)
  type!: TransactionType;

  @ApiProperty({ type: 'string', example: '1234.56' })
  @IsString()
  @Matches(POSITIVE_AMOUNT_PATTERN)
  @IsNulFree()
  amount!: string;

  @ApiProperty({ enum: CURRENCY_CODE_LIST, enumName: OPENAPI_ENUM_NAME.currencyCode })
  @IsIn(CURRENCY_CODE_LIST)
  currency!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @IsNulFree()
  categoryId!: string;

  @ApiProperty({ example: '2025-02-03' })
  @Matches(CALENDAR_DATE_PATTERN)
  @IsCalendarDate()
  date!: string;

  @ApiPropertyOptional({ default: '' })
  @ValidateIf((_dto, value) => value !== undefined)
  @IsString()
  @IsNulFree()
  note?: string;
}
