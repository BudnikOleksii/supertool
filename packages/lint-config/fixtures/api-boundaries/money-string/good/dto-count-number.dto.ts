import { ApiProperty } from '@nestjs/swagger';

export class TransactionImportPreviewResponseDto {
  @ApiProperty()
  totalRows!: number;

  @ApiProperty({ type: 'number' })
  transactionCount!: number;
}
