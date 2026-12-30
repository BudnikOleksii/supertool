import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

import { TRANSACTION_SEARCH_MAX_LENGTH } from '@supertool/config/src/api-limits/transaction-search';
import {
  DEFAULT_SORT_BY,
  DEFAULT_SORT_ORDER,
  TRANSACTION_SORT_BY_LIST,
  TRANSACTION_SORT_ORDER_LIST,
} from '@supertool/config/src/api-limits/transaction-sort';
import type {
  TransactionSortBy,
  TransactionSortOrder,
} from '@supertool/config/src/api-limits/transaction-sort';
import { CALENDAR_DATE_PATTERN } from '@supertool/core/src/primitives/date/calendar-date';

import type { TransactionType } from '../../../database/schemas/enums';

import { TRANSACTION_TYPE_LIST, transactionTypeEnum } from '../../../database/schemas/enums';
import { OPENAPI_ENUM_NAME } from '../../../shared/constants/openapi-enum-name';
import { IsCalendarDate } from '../../../shared/validators/is-calendar-date.decorator';
import { IsNulFree } from '../../../shared/validators/is-nul-free.decorator';
import { IsOrderedDateRange } from '../../../shared/validators/is-ordered-date-range.decorator';

@IsOrderedDateRange('dateFrom', 'dateTo')
export class TransactionFilterQueryDto {
  @ApiPropertyOptional({ example: '2025-02-01' })
  @IsOptional()
  @Matches(CALENDAR_DATE_PATTERN)
  @IsCalendarDate()
  dateFrom?: string;

  @ApiPropertyOptional({ example: '2025-02-28' })
  @IsOptional()
  @Matches(CALENDAR_DATE_PATTERN)
  @IsCalendarDate()
  dateTo?: string;

  @ApiPropertyOptional({
    enum: transactionTypeEnum.enumValues,
    enumName: OPENAPI_ENUM_NAME.transactionType,
  })
  @IsOptional()
  @IsIn(TRANSACTION_TYPE_LIST)
  type?: TransactionType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @IsNulFree()
  categoryId?: string;

  @ApiPropertyOptional({
    enum: TRANSACTION_SORT_BY_LIST,
    enumName: OPENAPI_ENUM_NAME.transactionSortBy,
    default: DEFAULT_SORT_BY,
  })
  @IsOptional()
  @IsIn(TRANSACTION_SORT_BY_LIST)
  sortBy?: TransactionSortBy;

  @ApiPropertyOptional({
    enum: TRANSACTION_SORT_ORDER_LIST,
    enumName: OPENAPI_ENUM_NAME.sortOrder,
    default: DEFAULT_SORT_ORDER,
  })
  @IsOptional()
  @IsIn(TRANSACTION_SORT_ORDER_LIST)
  sortOrder?: TransactionSortOrder;

  @ApiPropertyOptional({ maxLength: TRANSACTION_SEARCH_MAX_LENGTH })
  @IsOptional()
  @IsString()
  @MaxLength(TRANSACTION_SEARCH_MAX_LENGTH)
  @IsNulFree()
  search?: string;
}
