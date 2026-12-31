import { ApiProperty } from '@nestjs/swagger';

export class DailyLimitResponseDto {
  @ApiProperty({ type: 'integer' })
  calories!: number;

  @ApiProperty({ example: '2027-01-15', description: 'The first day with this limit' })
  startDate!: string;
}
