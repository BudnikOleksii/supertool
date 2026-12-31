import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Max, Min } from 'class-validator';

import {
  DAILY_LIMIT_MAX_CALORIES,
  DAILY_LIMIT_MIN_CALORIES,
} from '@supertool/config/src/api-limits/food-diary';

export class SetDailyLimitDto {
  @ApiProperty({
    type: 'integer',
    minimum: DAILY_LIMIT_MIN_CALORIES,
    maximum: DAILY_LIMIT_MAX_CALORIES,
  })
  @IsInt()
  @Min(DAILY_LIMIT_MIN_CALORIES)
  @Max(DAILY_LIMIT_MAX_CALORIES)
  calories!: number;
}
