import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';

import { IsCalendarDate } from './is-calendar-date.decorator';

const CUSTOM_MESSAGE = 'Pick a day that exists';

class CalendarDateFixtureDto {
  @IsCalendarDate()
  startDate!: unknown;
}

class CustomMessageFixtureDto {
  @IsCalendarDate({ message: CUSTOM_MESSAGE })
  startDate!: unknown;
}

const validateStartDate = async (
  fixtureDto: new () => object,
  startDate: unknown,
): Promise<string[]> => {
  const errorList = await validate(plainToInstance(fixtureDto, { startDate }));

  return errorList.flatMap((error) => Object.values(error.constraints ?? {}));
};

describe('IsCalendarDate', () => {
  it.each(['0000-01-01', '2025-02-30', true])(
    'rejects %s and names the property',
    async (startDate) => {
      const actualMessageList = await validateStartDate(CalendarDateFixtureDto, startDate);

      expect(actualMessageList).toEqual(['startDate must be a calendar date']);
    },
  );

  it('accepts a leap day', async () => {
    const actualMessageList = await validateStartDate(CalendarDateFixtureDto, '2024-02-29');

    expect(actualMessageList).toEqual([]);
  });

  it('prefers the message that the DTO passes', async () => {
    const actualMessageList = await validateStartDate(CustomMessageFixtureDto, '2025-02-30');

    expect(actualMessageList).toEqual([CUSTOM_MESSAGE]);
  });
});
