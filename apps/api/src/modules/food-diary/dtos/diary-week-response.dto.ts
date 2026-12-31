import { ApiProperty } from '@nestjs/swagger';

export class DiaryWeekDayResponseDto {
  @ApiProperty({ example: '2027-01-15' })
  date!: string;

  @ApiProperty()
  isToday!: boolean;

  @ApiProperty({ description: 'False for a day after today or before the first day of the diary' })
  isOpen!: boolean;

  @ApiProperty({ type: 'integer' })
  entryCount!: number;

  @ApiProperty({ type: 'integer', description: 'The total of the entries' })
  calories!: number;

  @ApiProperty({
    type: 'integer',
    nullable: true,
    description: 'The limit in force on this day; null before the first limit',
  })
  dailyLimit!: number | null;
}

export class DiaryWeekResponseDto {
  @ApiProperty({ example: '2027-01-15' })
  todayDate!: string;

  @ApiProperty({
    type: [DiaryWeekDayResponseDto],
    description: 'The seven days from Monday to Sunday',
  })
  dayList!: DiaryWeekDayResponseDto[];
}
