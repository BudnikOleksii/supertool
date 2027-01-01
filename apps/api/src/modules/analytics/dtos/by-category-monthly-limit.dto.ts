import { ApiProperty } from '@nestjs/swagger';

import { CURRENCY_CODE_LIST } from '@supertool/config/src/api-limits/currency';

import { OPENAPI_ENUM_NAME } from '../../../shared/constants/openapi-enum-name';
import { MonthlyLimitComparisonDto } from './monthly-limit-comparison.dto';

export class ByCategoryMonthlyLimitDto {
  @ApiProperty({ type: 'string', example: '5000.00' })
  amount!: string;

  @ApiProperty({ enum: CURRENCY_CODE_LIST, enumName: OPENAPI_ENUM_NAME.currencyCode })
  currency!: string;

  @ApiProperty({
    type: MonthlyLimitComparisonDto,
    nullable: true,
    description:
      'The limit compared with the total of the category; null when the limit has another currency than the totals',
  })
  comparison!: MonthlyLimitComparisonDto | null;
}
