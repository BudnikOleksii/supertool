import { ApiProperty } from '@nestjs/swagger';

import { RECURRING_TRANSACTION_STATUS_LIST } from '@supertool/config/src/api-limits/recurring-transaction';
import type { RecurringTransactionStatus } from '@supertool/config/src/api-limits/recurring-transaction';

import type { RecurrenceInterval, TransactionType } from '../../../database/schemas/enums';

import { recurrenceIntervalEnum, transactionTypeEnum } from '../../../database/schemas/enums';
import { OPENAPI_ENUM_NAME } from '../../../shared/constants/openapi-enum-name';

export class RecurringTransactionResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({
    enum: transactionTypeEnum.enumValues,
    enumName: OPENAPI_ENUM_NAME.transactionType,
  })
  type!: TransactionType;

  @ApiProperty({ type: 'string', example: '1234.56' })
  amount!: string;

  @ApiProperty({ example: 'UAH' })
  currency!: string;

  @ApiProperty()
  note!: string;

  @ApiProperty()
  categoryId!: string;

  @ApiProperty()
  categoryName!: string;

  @ApiProperty({ type: 'string', nullable: true })
  categoryParentName!: string | null;

  @ApiProperty({ example: '2027-01-05' })
  startDate!: string;

  @ApiProperty({
    enum: recurrenceIntervalEnum.enumValues,
    enumName: OPENAPI_ENUM_NAME.recurrenceInterval,
  })
  interval!: RecurrenceInterval;

  @ApiProperty({ type: 'integer' })
  step!: number;

  @ApiProperty({ type: 'string', nullable: true, example: '2027-12-05' })
  endDate!: string | null;

  @ApiProperty({
    type: 'string',
    nullable: true,
    example: '2027-02-05',
    description:
      'The nearest date from today on for which no transaction was created yet; null when none is left or the recurring transaction is paused',
  })
  nextDate!: string | null;

  @ApiProperty({
    enum: RECURRING_TRANSACTION_STATUS_LIST,
    enumName: OPENAPI_ENUM_NAME.recurringTransactionStatus,
    description:
      'The status on the day of the request: finished when no date is left, also for a paused one',
  })
  status!: RecurringTransactionStatus;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;
}
