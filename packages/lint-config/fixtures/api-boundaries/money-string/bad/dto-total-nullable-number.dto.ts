import { ApiProperty } from '@nestjs/swagger';

export class DailySpendingDayDto {
  @ApiProperty({ nullable: true })
  total!: number | null;
}
