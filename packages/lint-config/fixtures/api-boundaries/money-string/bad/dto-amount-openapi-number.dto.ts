import { ApiProperty } from '@nestjs/swagger';

export class MonthlySummaryResponseDto {
  @ApiProperty({ type: 'number', example: 12.5 })
  totalExpense!: string;
}
