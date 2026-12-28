import { ApiProperty } from '@nestjs/swagger';

import { PaginationMetaDto } from '../../../shared/dtos/pagination-meta.dto';
import { RecurringTransactionResponseDto } from './recurring-transaction-response.dto';

export class RecurringTransactionListResponseDto {
  @ApiProperty({ type: [RecurringTransactionResponseDto] })
  data!: RecurringTransactionResponseDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta!: PaginationMetaDto;
}
