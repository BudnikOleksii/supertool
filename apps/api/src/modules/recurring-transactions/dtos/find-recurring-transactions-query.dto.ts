import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';

import { RECURRING_TRANSACTION_STATUS_LIST } from '@supertool/config/src/api-limits/recurring-transaction';
import type { RecurringTransactionStatus } from '@supertool/config/src/api-limits/recurring-transaction';

import { OPENAPI_ENUM_NAME } from '../../../shared/constants/openapi-enum-name';
import { PaginationQueryDto } from '../../../shared/dtos/pagination-query.dto';

export class FindRecurringTransactionsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    enum: RECURRING_TRANSACTION_STATUS_LIST,
    enumName: OPENAPI_ENUM_NAME.recurringTransactionStatus,
  })
  @IsOptional()
  @IsIn(RECURRING_TRANSACTION_STATUS_LIST)
  status?: RecurringTransactionStatus;
}
