import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';

import { IsFirstDayOfMonth } from './is-first-day-of-month.decorator';

class FirstDayFixtureDto {
  @IsFirstDayOfMonth()
  startDate!: unknown;
}

const validateStartDate = async (startDate: unknown): Promise<string[]> => {
  const dto = plainToInstance(FirstDayFixtureDto, { startDate });
  const errorList = await validate(dto);

  return errorList.flatMap((error) => Object.values(error.constraints ?? {}));
};

describe('IsFirstDayOfMonth', () => {
  it.each(['2024-03-02', '2024-03-10', '2024-03-11', '2024-03-21', '2024-03-31', '2024-02-29'])(
    'rejects %s and names the property',
    async (startDate) => {
      const actualMessageList = await validateStartDate(startDate);

      expect(actualMessageList).toEqual(['startDate must be the first day of a month']);
    },
  );

  it.each(['2024-03-01', '2024-12-01'])('accepts %s', async (startDate) => {
    const actualMessageList = await validateStartDate(startDate);

    expect(actualMessageList).toEqual([]);
  });

  it.each(['2024-3-1', '2024-02-30', true, null, undefined])(
    'leaves %s, which is not a calendar date, to the other validators',
    async (startDate) => {
      const actualMessageList = await validateStartDate(startDate);

      expect(actualMessageList).toEqual([]);
    },
  );
});
