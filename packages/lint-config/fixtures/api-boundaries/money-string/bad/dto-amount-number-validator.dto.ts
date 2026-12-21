import { ApiProperty } from '@nestjs/swagger';
import { IsNumber } from 'class-validator';

export class CreateTransactionDto {
  @ApiProperty({ type: 'string' })
  @IsNumber()
  amount!: string;
}
