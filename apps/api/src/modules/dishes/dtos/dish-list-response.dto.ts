import { ApiProperty } from '@nestjs/swagger';

import { PaginationMetaDto } from '../../../shared/dtos/pagination-meta.dto';
import { DishResponseDto } from './dish-response.dto';

export class DishListResponseDto {
  @ApiProperty({ type: [DishResponseDto] })
  data!: DishResponseDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta!: PaginationMetaDto;
}
