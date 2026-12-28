import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsString } from 'class-validator';

import {
  MAX_BULK_DELETE_IDS,
  MIN_BULK_DELETE_IDS,
} from '@supertool/config/src/api-limits/transaction-bulk';

import { IsNulFree } from '../../../shared/validators/is-nul-free.decorator';

export class BulkDeleteRecurringTransactionsDto {
  @ApiProperty({
    uniqueItems: true,
    type: [String],
    minItems: MIN_BULK_DELETE_IDS,
    maxItems: MAX_BULK_DELETE_IDS,
    example: ['0192f1a0-1c2d-7e3f-8a9b-0c1d2e3f4a5b'],
  })
  @IsArray()
  @ArrayMinSize(MIN_BULK_DELETE_IDS)
  @ArrayMaxSize(MAX_BULK_DELETE_IDS)
  @ArrayUnique()
  @IsString({ each: true })
  @IsNulFree({ each: true })
  idList!: string[];
}
