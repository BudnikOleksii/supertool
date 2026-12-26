import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, ValidateIf } from 'class-validator';

import { IsNulFree } from '../../../shared/validators/is-nul-free.decorator';

export class DeleteCategoryDto {
  @ApiPropertyOptional({ type: String })
  @ValidateIf((_dto, value) => value !== undefined)
  @IsString()
  @IsNulFree()
  reassignTransactionsToCategoryId?: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  @IsNulFree()
  reassignChildrenToParentId?: string | null;
}
