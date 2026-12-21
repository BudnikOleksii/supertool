import { ApiProperty } from '@nestjs/swagger';

export class TransactionResponseDto {
  @ApiProperty({ type: 'string', example: '1234.56' })
  amount!: string;

  @ApiProperty({ type: 'string', example: '45.99' })
  totalExpense!: string;
}
