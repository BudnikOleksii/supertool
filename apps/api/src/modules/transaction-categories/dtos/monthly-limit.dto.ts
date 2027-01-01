import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString, Matches } from 'class-validator';

import { CURRENCY_CODE_LIST } from '@supertool/config/src/api-limits/currency';
import { POSITIVE_AMOUNT_PATTERN } from '@supertool/config/src/api-limits/transaction-validation';

import { OPENAPI_ENUM_NAME } from '../../../shared/constants/openapi-enum-name';
import { IsNulFree } from '../../../shared/validators/is-nul-free.decorator';

export class MonthlyLimitDto {
  @ApiProperty({ type: 'string', example: '5000.00' })
  @IsString()
  @Matches(POSITIVE_AMOUNT_PATTERN)
  @IsNulFree()
  amount!: string;

  @ApiProperty({ enum: CURRENCY_CODE_LIST, enumName: OPENAPI_ENUM_NAME.currencyCode })
  @IsIn(CURRENCY_CODE_LIST)
  currency!: string;
}
