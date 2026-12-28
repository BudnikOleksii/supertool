import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, ValidateIf } from 'class-validator';

import { IsNulFree } from '../../../shared/validators/is-nul-free.decorator';

export class ImportTransactionsDto {
  @ApiPropertyOptional({ type: String })
  @ValidateIf((_dto, value) => value !== undefined)
  @IsString()
  @IsNulFree()
  previewToken?: string;
}
