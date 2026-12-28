import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsInt, IsNotEmpty, IsString, Matches, Max, Min, ValidateIf } from 'class-validator';

import { CURRENCY_CODE_LIST } from '@supertool/config/src/api-limits/currency';
import {
  RECURRING_TRANSACTION_MAX_STEP,
  RECURRING_TRANSACTION_MIN_STEP,
} from '@supertool/config/src/api-limits/recurring-transaction';
import { POSITIVE_AMOUNT_PATTERN } from '@supertool/config/src/api-limits/transaction-validation';
import { CALENDAR_DATE_PATTERN } from '@supertool/core/src/primitives/date/calendar-date';

import type { RecurrenceInterval, TransactionType } from '../../../database/schemas/enums';

import {
  RECURRENCE_INTERVAL_LIST,
  recurrenceIntervalEnum,
  TRANSACTION_TYPE_LIST,
  transactionTypeEnum,
} from '../../../database/schemas/enums';
import { OPENAPI_ENUM_NAME } from '../../../shared/constants/openapi-enum-name';
import { IsCalendarDate } from '../../../shared/validators/is-calendar-date.decorator';
import { IsNulFree } from '../../../shared/validators/is-nul-free.decorator';
import { IsOrderedDateRange } from '../../../shared/validators/is-ordered-date-range.decorator';

@IsOrderedDateRange('startDate', 'endDate')
export class CreateRecurringTransactionDto {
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

  @ApiPropertyOptional({ default: '' })
  @ValidateIf((_dto, value) => value !== undefined)
  @IsString()
  @IsNulFree()
  note?: string;

  @ApiProperty({
    example: '2027-01-05',
    description: 'The day from which the dates are counted; a day in the past sets the rhythm only',
  })
  @Matches(CALENDAR_DATE_PATTERN)
  @IsCalendarDate()
  startDate!: string;

  @ApiProperty({
    enum: recurrenceIntervalEnum.enumValues,
    enumName: OPENAPI_ENUM_NAME.recurrenceInterval,
  })
  @IsIn(RECURRENCE_INTERVAL_LIST)
  interval!: RecurrenceInterval;

  @ApiProperty({
    type: 'integer',
    minimum: RECURRING_TRANSACTION_MIN_STEP,
    maximum: RECURRING_TRANSACTION_MAX_STEP,
    description: 'Every how many intervals the transaction repeats',
  })
  @IsInt()
  @Min(RECURRING_TRANSACTION_MIN_STEP)
  @Max(RECURRING_TRANSACTION_MAX_STEP)
  step!: number;

  @ApiPropertyOptional({
    example: '2027-12-05',
    description: 'The last day on which a date can fall; without it the rule has no end',
  })
  @ValidateIf((_dto, value) => value !== undefined)
  @Matches(CALENDAR_DATE_PATTERN)
  @IsCalendarDate()
  endDate?: string;
}
