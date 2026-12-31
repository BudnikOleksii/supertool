import { PickType } from '@nestjs/swagger';

import { CreateDiaryEntryDto } from './create-diary-entry.dto';

export class UpdateDiaryEntryDto extends PickType(CreateDiaryEntryDto, [
  'quantity',
  'calories',
  'name',
] as const) {}
