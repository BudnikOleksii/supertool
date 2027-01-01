import { ApiProperty } from '@nestjs/swagger';

import { PaginationMetaDto } from '../../../shared/dtos/pagination-meta.dto';

export class RecipeSummaryResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;
}

export class RecipeListResponseDto {
  @ApiProperty({ type: [RecipeSummaryResponseDto] })
  data!: RecipeSummaryResponseDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta!: PaginationMetaDto;
}
