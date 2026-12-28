import { ApiPropertyOptional, IntersectionType } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

import { TRANSACTION_SEARCH_MAX_LENGTH } from '@supertool/config/src/api-limits/transaction-search';

import { PaginationQueryDto } from '../../../shared/dtos/pagination-query.dto';
import { IsNulFree } from '../../../shared/validators/is-nul-free.decorator';
import { TransactionFilterQueryDto } from './transaction-filter-query.dto';

export class FindTransactionsQueryDto extends IntersectionType(
  PaginationQueryDto,
  TransactionFilterQueryDto,
) {
  @ApiPropertyOptional({ maxLength: TRANSACTION_SEARCH_MAX_LENGTH })
  @IsOptional()
  @IsString()
  @MaxLength(TRANSACTION_SEARCH_MAX_LENGTH)
  @IsNulFree()
  search?: string;
}
