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

  @ApiProperty({
    type: 'integer',
    nullable: true,
    description: 'The limit in force on this day; null before the first limit',
  })
  dailyLimit!: number | null;
}
