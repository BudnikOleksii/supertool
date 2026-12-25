import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, ValidateIf } from 'class-validator';

export class DeleteCategoryDto {
  @ApiPropertyOptional({ type: String })
  @ValidateIf((_dto, value) => value !== undefined)
  @IsString()
  reassignTransactionsToCategoryId?: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  reassignChildrenToParentId?: string | null;
}
