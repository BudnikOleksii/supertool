import { ApiProperty } from '@nestjs/swagger';

import { DiaryEntryResponseDto } from './diary-entry-response.dto';

export class DiaryDayResponseDto {
  @ApiProperty({ example: '2027-01-15' })
  date!: string;

  @ApiProperty()
  isToday!: boolean;

  @ApiProperty({ type: [DiaryEntryResponseDto], description: 'In the order of the recording' })
  entryList!: DiaryEntryResponseDto[];

  @ApiProperty({ type: 'integer', description: 'The total of the entries' })
  calories!: number;
}
