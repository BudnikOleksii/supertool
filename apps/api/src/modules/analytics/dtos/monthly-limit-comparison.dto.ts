import { ApiProperty } from '@nestjs/swagger';

import type { MonthlyLimitResult } from '../monthly-limit-result';

import { OPENAPI_ENUM_NAME } from '../../../shared/constants/openapi-enum-name';
import { MONTHLY_LIMIT_RESULT } from '../monthly-limit-result';

export class MonthlyLimitComparisonDto {
  @ApiProperty({
    enum: Object.values(MONTHLY_LIMIT_RESULT),
    enumName: OPENAPI_ENUM_NAME.monthlyLimitResult,
    description: 'A total that is equal to the limit gives "left"',
  })
  result!: MonthlyLimitResult;

  @ApiProperty({
    type: 'string',
    example: '1200.00',
    description: 'How much is left of the limit or over it, never negative',
  })
  amount!: string;
}
